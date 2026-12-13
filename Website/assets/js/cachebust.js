(() => {
    const REPO = "Jack105WA/Jack105WA.github.io";
    const BRANCH = "main";
    const STORAGE_KEY = "site-commit";

    const updateAssets = (version) => {
        document.querySelectorAll('link[rel="stylesheet"]').forEach(link => {
            const url = new URL(link.href);
            url.searchParams.set("v", version);
            link.href = url.href;
        });
    };

    async function checkCommit() {
        try {
            const response = await fetch(
                `https://api.github.com/repos/${REPO}/commits?sha=${BRANCH}&path=Website&per_page=1`,
                { cache: "no-store" }
            );

            if (!response.ok) throw new Error(`GitHub API: ${response.status}`);

            const commits = await response.json();
            const latestCommit = commits[0]?.sha;

            if (!latestCommit) return;

            const previousCommit = localStorage.getItem(STORAGE_KEY);

            if (previousCommit !== latestCommit) {
                localStorage.setItem(STORAGE_KEY, latestCommit);
                updateAssets(latestCommit);
                window.location.reload();
            } else {
                updateAssets(latestCommit);
            }
        } catch (error) {
            console.warn("[Cache Buster]", error);
        }
    }

    const savedCommit = localStorage.getItem(STORAGE_KEY);

    if (savedCommit) updateAssets(savedCommit);

    checkCommit();
})();