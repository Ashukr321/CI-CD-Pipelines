<p align="center">
  <img src="resources/cicd_banner.svg" alt="CI/CD Pipelines for Node.js Projects" width="100%"/>
</p>

<p align="center">
  <a href="current-stable-cicd-tools/INTEGRATION_GUIDE.md">
    <img src="resources/cicd_tools_integration_flow.svg" alt="CI/CD Tools Integration Flow" width="100%"/>
  </a>
</p>

# CI/CD Pipelines for Node.js Projects

## Map

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="diagrams/svg/mind-map-dark.svg">
  <img src="diagrams/svg/mind-map-light.svg" alt="Mind map of every section: Tools, GitHub Runners, GitLab CI, Jenkins, CircleCI, Interview Questions and Resources">
</picture>

- **Tools:** [Overview](README.md) · [Tools list](current-stable-cicd-tools/README.md) · [Integration Guide](current-stable-cicd-tools/INTEGRATION_GUIDE.md)
- **GitHub Runners:** [English](github-runners/README.md) · [Hinglish](github-runners/README.hinglish.md) · [हिंदी](github-runners/README.hi.md)
- **GitLab CI:** [English](gitlab-ci/README.md) · [Hinglish](gitlab-ci/README.hinglish.md) · [हिंदी](gitlab-ci/README.hi.md)
- **Jenkins:** [English](Jenkins/README.md) · [Hinglish](Jenkins/README.hinglish.md) · [हिंदी](Jenkins/README.hi.md)
- **CircleCI:** [English](circle-ci/README.md) · [Hinglish](circle-ci/README.hinglish.md) · [हिंदी](circle-ci/README.hi.md)
- **Interview Questions:** GitHub Runners: [English](interview-questions/github-runners.md) · [Hinglish](interview-questions/github-runners.hinglish.md) · [हिंदी](interview-questions/github-runners.hi.md); GitLab CI: [English](interview-questions/gitlab-ci.md) · [Hinglish](interview-questions/gitlab-ci.hinglish.md) · [हिंदी](interview-questions/gitlab-ci.hi.md); CircleCI: [English](interview-questions/circle-ci.md) · [Hinglish](interview-questions/circle-ci.hinglish.md) · [हिंदी](interview-questions/circle-ci.hi.md)
- **[Resources](resources)**

## Tools

- [Current Stable Tools for CI/CD](current-stable-cicd-tools/README.md): tools list by pipeline stage
- [CI/CD Integration Guide](current-stable-cicd-tools/INTEGRATION_GUIDE.md): how they connect, with full configs for testing, security, Docker, deploy, Nginx/SSL, and monitoring

## GitHub Actions Runners

- Deep dive into runner architecture, types, and pricing: [English](github-runners/README.md) · [Hinglish](github-runners/README.hinglish.md) · [हिंदी](github-runners/README.hi.md)

## Same Pipeline on Other Platforms

| Platform | Pipeline file | Guide |
|----------|---------------|-------|
| GitLab CI/CD | [`.gitlab-ci.yml`](gitlab-ci/.gitlab-ci.yml) | [English](gitlab-ci/README.md) · [Hinglish](gitlab-ci/README.hinglish.md) · [हिंदी](gitlab-ci/README.hi.md) |
| Jenkins | [`Jenkinsfile`](Jenkins/Jenkinsfile) | [English](Jenkins/README.md) · [Hinglish](Jenkins/README.hinglish.md) · [हिंदी](Jenkins/README.hi.md) |
| CircleCI | [`.circleci/config.yml`](circle-ci/.circleci/config.yml) | [English](circle-ci/README.md) · [Hinglish](circle-ci/README.hinglish.md) · [हिंदी](circle-ci/README.hi.md) |

## Interview Questions

Scenario-based, with answers:

- GitHub Runners: [English](interview-questions/github-runners.md) · [Hinglish](interview-questions/github-runners.hinglish.md) · [हिंदी](interview-questions/github-runners.hi.md)
- GitLab CI: [English](interview-questions/gitlab-ci.md) · [Hinglish](interview-questions/gitlab-ci.hinglish.md) · [हिंदी](interview-questions/gitlab-ci.hi.md)
- CircleCI: [English](interview-questions/circle-ci.md) · [Hinglish](interview-questions/circle-ci.hinglish.md) · [हिंदी](interview-questions/circle-ci.hi.md)

## Resources

| Diagram | Preview |
|---------|---------|
| [CI/CD with GitHub Actions](resources/cicd_github_actions_flow.svg) | <img src="resources/cicd_github_actions_flow.svg" width="300"/> |
| [GitHub Runner Architecture](resources/github_runner_architecture.svg) | <img src="resources/github_runner_architecture.svg" width="300"/> |
| [CI/CD Tools Integration Flow](resources/cicd_tools_integration_flow.svg) | <img src="resources/cicd_tools_integration_flow.svg" width="300"/> |
| [Dockerfile DevOps Flow](resources/dockerfile_devops_flow.svg) | <img src="resources/dockerfile_devops_flow.svg" width="300"/> |
| [Domain to Docker Full Flow](resources/domain_to_docker_full_flow.svg) | <img src="resources/domain_to_docker_full_flow.svg" width="300"/> |
| [Why Nginx Exists](resources/why_nginx_exists.svg) | <img src="resources/why_nginx_exists.svg" width="300"/> |
| [Hostinger DNS Records](resources/hostinger_dns_records.svg) | <img src="resources/hostinger_dns_records.svg" width="300"/> |
| [Hostinger Subdomain Steps](resources/hostinger_subdomain_steps.svg) | <img src="resources/hostinger_subdomain_steps.svg" width="300"/> |

## Credits

Diagrams in [`diagrams/`](diagrams) are made with [Archify](https://github.com/tt-a1i/archify) (Apache-2.0, see [LICENSE](diagrams/svg/LICENSE) and [NOTICE](diagrams/svg/NOTICE)). To change one, edit its `.json` file and run [`diagrams/build.mjs`](diagrams/build.mjs).
