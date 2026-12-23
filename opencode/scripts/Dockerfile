FROM node:22-bookworm-slim

ENV LANG=C.UTF-8 \
    LC_ALL=C.UTF-8

RUN apt-get update && apt-get install -y --no-install-recommends \
    git \
    curl \
    ca-certificates \
    procps \
    ripgrep \
    python3 \
    make \
    g++ \
    sudo \
    && rm -rf /var/lib/apt/lists/* \
    && echo "node ALL=(root) NOPASSWD: /usr/bin/apt-get, /usr/bin/apt" > /etc/sudoers.d/node-apt \
    && chmod 0440 /etc/sudoers.d/node-apt

# Install OpenCode V2 globally
RUN npm install -g @opencode/cli && opencode --version

# Allow dynamic host usernames under /home
RUN chmod 777 /home

CMD ["opencode"]
