export const SITE = {
  name: "CI/CD Pipelines for Node.js",
  shortName: "CI/CD Docs",
  description:
    "Build, test, scan and deploy Node.js apps with GitHub Actions, GitLab CI, Jenkins and CircleCI, explained in English, Hinglish and Hindi.",
  accent: "#2563eb",
  url: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
  // Links to non-note files (Jenkinsfile, .gitlab-ci.yml…) open here.
  repoUrl: "https://github.com/Ashukr321/CI-CD-Pipelines",
  repoBranch: "main",
  keywords: [
    "CI/CD",
    "DevOps",
    "Node.js",
    "GitHub Actions",
    "GitLab CI",
    "Jenkins",
    "CircleCI",
    "Docker",
    "Hindi",
    "Hinglish",
  ],
};

// The repo's folders aren't numbered, so this sets their order and titles.
// Unlisted folders are still picked up, after these, sorted by name.
export const CATEGORY_ORDER: { dir: string; title: string }[] = [
  { dir: "current-stable-cicd-tools", title: "Tools" },
  { dir: "github-runners", title: "GitHub Runners" },
  { dir: "gitlab-ci", title: "GitLab CI" },
  { dir: "Jenkins", title: "Jenkins" },
  { dir: "circle-ci", title: "CircleCI" },
  { dir: "interview-questions", title: "Interview Questions" },
  { dir: "resources", title: "Resources" },
];

// Repo images that are not part of the notes. Empty: every image is used.
export const IGNORED_IMAGES: string[] = [];
