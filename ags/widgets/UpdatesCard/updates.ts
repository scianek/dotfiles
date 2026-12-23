import { exec } from "../../utils/exec";

export interface PackageUpdate {
    name: string;
    from: string;
    to: string;
    /** Sync database name, `aur` for AUR packages, empty when unknown. */
    repo: string;
}

export interface UpdateSummary {
    packages: PackageUpdate[];
    aur: number;
}

// `pkg 1.0-1 -> 1.1-1`, with yay appending the AUR age as ` [2d3h]`.
const LINE = /^(\S+)\s+(\S+)\s+->\s+(\S+)/;
const FIELD = /^\s*(Repository|Name)\s*:\s*(.+)$/;

function parse(output: string, repo: string): PackageUpdate[] {
    return output
        .split("\n")
        .map((line) => LINE.exec(line.trim()))
        .filter((match): match is RegExpExecArray => match !== null)
        .map(([, name, from, to]) => ({ name, from, to, repo }));
}

/**
 * checkupdates only prints package names, so `pacman -Si` supplies the sync
 * database each one belongs to. It is batched because the sync databases are
 * local and a lookup per package would take hundreds of calls.
 */
async function readRepos(names: string[]): Promise<Record<string, string>> {
    const repos: Record<string, string> = {};
    const CHUNK = 50;

    for (let index = 0; index < names.length; index += CHUNK) {
        const out = await exec(["pacman", "-Si", ...names.slice(index, index + CHUNK)]);
        let repo = "";

        for (const line of out.split("\n")) {
            const field = FIELD.exec(line);
            if (!field) continue;

            if (field[1] === "Repository") repo = field[2].trim();
            else if (repo) repos[field[2].trim()] = repo;
        }
    }

    return repos;
}

/**
 * Repo updates come from checkupdates, which syncs into a scratch database, so
 * the real pacman db is left alone and a stale db can't hide updates. AUR
 * packages are not in any sync db, so yay is asked separately.
 */
export async function readUpdates(): Promise<UpdateSummary> {
    const [repoOut, aurOut] = await Promise.all([
        exec(["checkupdates"]),
        exec(["yay", "-Qua"]),
    ]);

    const aur = parse(aurOut, "aur");
    const repo = parse(repoOut, "");
    const repos = await readRepos(repo.map((update) => update.name));

    return {
        packages: [
            ...repo.map((update) => ({ ...update, repo: repos[update.name] ?? "" })),
            ...aur,
        ],
        aur: aur.length,
    };
}
