# Changelog

## [0.4.0](https://github.com/furio-labs/furio-kit/compare/furio-kit-v0.3.1...furio-kit-v0.4.0) (2026-12-22)


### ⚠ BREAKING CHANGES

* Node 22 is no longer supported. The main-protection ruleset must require the (Node 24) and (Node 26) checks instead of (Node 22) and (Node 24).
* **auth:** AUTH0_DOMAIN/AUTH0_CLIENT_* and PING_* are replaced by OIDC_ISSUER, OIDC_CLIENT_ID, OIDC_CLIENT_SECRET and OIDC_ROLE_CLAIM. openid-client and jose (MIT, server-only, no client JS) are now dependencies.

### Features

* **auth:** rate-limit login attempts per account and per client ([444fdde](https://github.com/furio-labs/furio-kit/commit/444fddeac0a200d38d6a4544663bc276c9b0f03d))
* **auth:** replace hand-built Auth0/Ping login URLs with a real OIDC flow ([59f3998](https://github.com/furio-labs/furio-kit/commit/59f39983fac42e19ba175795efb72a3d54efee5d))


### Bug Fixes

* **proxy:** validate x-request-id and forward it to server code ([942171e](https://github.com/furio-labs/furio-kit/commit/942171ec0f9a07ccd88b6f92b421e734f3a05238))
* **security:** close CSP gaps and add deploymentId ([5e09ac9](https://github.com/furio-labs/furio-kit/commit/5e09ac9e4abdca685c753aa1d8214335b0e3071b))


### Build System

* **deps:** upgrade all dependencies and clear audit advisories ([d98b7d2](https://github.com/furio-labs/furio-kit/commit/d98b7d2aa910988aaf5efa4785072c4b6e2c06f6))
* **deps:** upgrade all dependencies, clear audit advisories, fix Biome config ([cb3c6da](https://github.com/furio-labs/furio-kit/commit/cb3c6da380e6626a71ca5f8866d815161dcac654))
* drop Node 22, recommend Node 26 LTS ([1e6ccff](https://github.com/furio-labs/furio-kit/commit/1e6ccff4c868da01504c70027a9b0af2e7b58fbd))
* raise engines.node to jsdom 31's floor ([f69e955](https://github.com/furio-labs/furio-kit/commit/f69e955b51eef65e7717ea279b003ce089223056))


### Documentation

* add a production checklist for starting a new project ([139c2d1](https://github.com/furio-labs/furio-kit/commit/139c2d1b80b0dad303d4b3aa8d33fc79ea7f2e3b))
* **adr:** record what each ADR's implementation actually is ([319630e](https://github.com/furio-labs/furio-kit/commit/319630e028cbabf7206952345a2fa7e482bd640c))
* **auth:** document the OIDC flow, its env vars and login rate limiting ([99cfa01](https://github.com/furio-labs/furio-kit/commit/99cfa0129ab7da5973055b6e2cee1599556cdf8e))
* correct Dependabot auto-merge drift and silence types orphan warning ([24d0a52](https://github.com/furio-labs/furio-kit/commit/24d0a52d904814b6ead579be22d73bdf94b40092))
* update framework floor to Next.js 16.5 measurements ([f87f558](https://github.com/furio-labs/furio-kit/commit/f87f558f7613e52ec6c4424e19aba2ba7f8a8c3e))

## [0.3.1](https://github.com/furio-labs/furio-kit/compare/furio-kit-v0.3.0...furio-kit-v0.3.1) (2026-10-27)


* release 0.3.1 ([18f7f06](https://github.com/furio-labs/furio-kit/commit/18f7f06c054657eac5f75feb3af9eb0f74a98b32))


### Documentation

* bring docs and wiki up to date with v0.3.0 ([f1a5356](https://github.com/furio-labs/furio-kit/commit/f1a53562849ee151a4bec470239693b19aa645c1))
* bring docs and wiki up to date with v0.3.0 ([4997dd9](https://github.com/furio-labs/furio-kit/commit/4997dd9ec817979e8596590c14e5eb840b679a61))

## [0.3.0](https://github.com/furio-labs/furio-kit/compare/furio-kit-v0.2.2...furio-kit-v0.3.0) (2026-10-27)


### ⚠ BREAKING CHANGES

* **auth:** NEXT_PUBLIC_API_URL is replaced by the server-only API_URL. usePermission must be imported from @/shared/auth/client and server helpers from @/shared/auth/server; the @/shared/auth barrel no longer exports authAdapter or usePermission. loginAction now takes (formData) and redirects instead of returning LoginActionState (type removed). Auth0/Ping adapters build their callback URL from APP_BASE_URL.
* **ui:** NEXT_PUBLIC_UI_KIT_CONNECTED no longer has any effect; adapters never throw at runtime. Connect a design system by pointing the #ui-kit entry in package.json "imports" at a kit that satisfies src/shared/ui/kit/CONTRACT.md. A missing export fails tsc and next build.

### Features

* **auth:** select auth adapter via AUTH_PROVIDER, split server/client entry points ([30f93a8](https://github.com/furio-labs/furio-kit/commit/30f93a8dca2a7c139e3890c87656a806d4498739))
* split route groups by JS cost and add route/adapter generators ([ee5872f](https://github.com/furio-labs/furio-kit/commit/ee5872fe0e7bd2a7a14b9e7770c3b154c7502606))
* **ui:** swap design systems through the #ui-kit alias ([1b58d4f](https://github.com/furio-labs/furio-kit/commit/1b58d4ffb190f24825e036baf346ad3d883be76f))


### Bug Fixes

* match script tags case-insensitively in the budget cross-check ([cf02532](https://github.com/furio-labs/furio-kit/commit/cf02532824c3c24224a1150bc718a913e06d19df))


### Build System

* add @swc/core so dependency-cruiser can parse TypeScript ([afefab3](https://github.com/furio-labs/furio-kit/commit/afefab350395778fc72dc7c02ee1050d1e2e709d))
* add boundary, import-graph and budget tooling scaffolding ([0514661](https://github.com/furio-labs/furio-kit/commit/05146612f912d2882abe6981c58aa7eddd6d9ebc))


### Code Refactoring

* finish semantic tokens and wire integration follow-ups ([492467e](https://github.com/furio-labs/furio-kit/commit/492467e0280217c4f6c737e755b6687d0b77d3b9))


### Performance

* keep shared adapters server-side so they cost no client JS ([6bf4781](https://github.com/furio-labs/furio-kit/commit/6bf4781a32a02290cc4bed3cb23a0ac705c85305))


### Documentation

* add framework/JS-floor and CSP ADRs, performance guide ([4d29307](https://github.com/furio-labs/furio-kit/commit/4d29307ce7448404a0ac8bf8738718050775b12f))
* refresh wiki for current toolchain ([137ebc8](https://github.com/furio-labs/furio-kit/commit/137ebc80652679a8c4317c6e7dfe6fadf1fa9cb0))
* update assistant instructions for bundle-first architecture ([2d9dee1](https://github.com/furio-labs/furio-kit/commit/2d9dee16668a48398ff0e610ce6292afd8624eba))

## [0.2.2](https://github.com/furio-labs/furio-kit/compare/furio-kit-v0.2.1...furio-kit-v0.2.2) (2026-10-27)


### 🔒 Security

* **deps:** clear all 40 audit advisories with in-range bumps ([1522985](https://github.com/furio-labs/furio-kit/commit/1522985f893159a2f751a2ad1e5ff6ae3347fb0e))


### Build System

* **deps:** upgrade TypeScript 7, vitest 5, jsdom 30, `@types/node` 26 ([23b5aac](https://github.com/furio-labs/furio-kit/commit/23b5aac278dd77bc7c31af961b4b11417f478ad0))
* enforce pnpm as the only package manager ([13b9251](https://github.com/furio-labs/furio-kit/commit/13b92511bd3044bdd9824eab95f9fff3b6df4e04))
* enforce pnpm as the only package manager ([942f223](https://github.com/furio-labs/furio-kit/commit/942f22319f460770029fe24470d29061ec3ce172))
* migrate to pnpm 12 ([a165528](https://github.com/furio-labs/furio-kit/commit/a16552863a178f3854ff1c2e4369d0cd8db468db))

## [0.2.1](https://github.com/furio-labs/furio-kit/compare/furio-kit-v0.2.0...furio-kit-v0.2.1) (2026-07-25)


### Bug Fixes

* bump package versions ([09e9c5f](https://github.com/furio-labs/furio-kit/commit/09e9c5fc1166d7376bc0bafc4a25dfc60aa0dcdd))
* remove gtnexus from stack ([4b9217e](https://github.com/furio-labs/furio-kit/commit/4b9217ee90f5b8644d4ee64257626c563ba6fb7e))


### Documentation

* document branch protection setup for adopters ([#60](https://github.com/furio-labs/furio-kit/issues/60)) ([031de0e](https://github.com/furio-labs/furio-kit/commit/031de0e881e52f307d8ed1a621b3c0042b59c712))

## [0.2.0](https://github.com/furio-labs/furio-kit/compare/furio-kit-v0.1.0...furio-kit-v0.2.0) (2026-06-24)


### Features

* add .gitignore file ([ba0c84d](https://github.com/furio-labs/furio-kit/commit/ba0c84dd451a002c861473d01fe0aa8d9675da69))
* Adding recomendation from consumer ([#20](https://github.com/furio-labs/furio-kit/issues/20)) ([b47e5e4](https://github.com/furio-labs/furio-kit/commit/b47e5e497eeb30e278d93081c46dcca1bf712440))
* convert to production boilerplate ([2b2f8ca](https://github.com/furio-labs/furio-kit/commit/2b2f8cab2f1455ec4bb6f5a1ce6497eb488806a6))
* Create initial setup ([6b08355](https://github.com/furio-labs/furio-kit/commit/6b08355dfe3b9e4788cf706a657ae36ed18f0c23))
* **dep:** Update pnpm dependency ([#19](https://github.com/furio-labs/furio-kit/issues/19)) ([09516cc](https://github.com/furio-labs/furio-kit/commit/09516cc2135489fe60a98603c7dec4e544629b81))
* improve boilerplate architecture security landscape ([#25](https://github.com/furio-labs/furio-kit/issues/25)) ([afe0c07](https://github.com/furio-labs/furio-kit/commit/afe0c07ffcf39abfbb2c5bbc9cc7ab2679ab1558))
* update .gitignore ([8f5d056](https://github.com/furio-labs/furio-kit/commit/8f5d056c2bdb52b50ec2c0c968a87eca5d63dc66))


### Bug Fixes

* correct repo owner in degit and clone URLs ([49da933](https://github.com/furio-labs/furio-kit/commit/49da933e8539f0994aa351b3a65b191c7860cf1a))
* dependand bot runner ([8912baa](https://github.com/furio-labs/furio-kit/commit/8912baa8aa8738ac5d6368c0ff38bcbb8cf39bde))
* ensure security and build commits trigger patch releases ([87dafdc](https://github.com/furio-labs/furio-kit/commit/87dafdc4ff0157d36c8e5829979f2ae0b87572d5))
* migrate middleware to proxy (Next.js 16) ([848355a](https://github.com/furio-labs/furio-kit/commit/848355aa952e106d358b7ae593bb434032da80bc))
* Remove outadated AGENT.md ([cf3b768](https://github.com/furio-labs/furio-kit/commit/cf3b768200604be46225345fae7d8424ce44f363))
* upgrade pipeline runner version ([0a4b4f0](https://github.com/furio-labs/furio-kit/commit/0a4b4f0d60dd4da0a75e11d6ab192f27fd17d005))
* upgrade vite to 7.3.2 to address HIGH severity CVEs ([#18](https://github.com/furio-labs/furio-kit/issues/18)) ([484fa2d](https://github.com/furio-labs/furio-kit/commit/484fa2db995a2b449bab26b9a1ec098fb3075144))


### Build System

* **deps-dev:** bump @biomejs/biome from 2.4.6 to 2.4.8 ([#6](https://github.com/furio-labs/furio-kit/issues/6)) ([339332b](https://github.com/furio-labs/furio-kit/commit/339332bdf4b52505458896538606551fe9bda021))
* **deps-dev:** bump @tailwindcss/postcss from 4.2.1 to 4.2.2 ([#10](https://github.com/furio-labs/furio-kit/issues/10)) ([b9afe8b](https://github.com/furio-labs/furio-kit/commit/b9afe8bdac030ddb25092c8da2d46c34eeab411b))
* **deps-dev:** bump @types/node from 25.3.5 to 25.5.0 ([#2](https://github.com/furio-labs/furio-kit/issues/2)) ([2de658c](https://github.com/furio-labs/furio-kit/commit/2de658caa669fa7a3b1f851300465166e67ef3af))
* **deps-dev:** bump jsdom from 28.1.0 to 29.0.0 ([#5](https://github.com/furio-labs/furio-kit/issues/5)) ([861e777](https://github.com/furio-labs/furio-kit/commit/861e777509a140a7119d19b8015bb42d22cba8eb))
* **deps-dev:** bump tailwindcss from 4.2.1 to 4.2.2 ([#8](https://github.com/furio-labs/furio-kit/issues/8)) ([308921c](https://github.com/furio-labs/furio-kit/commit/308921c05fc7356bc227534e089527412445dbfd))
* **deps-dev:** bump vite from 7.3.2 to 7.3.5 ([#26](https://github.com/furio-labs/furio-kit/issues/26)) ([bd7e898](https://github.com/furio-labs/furio-kit/commit/bd7e89862641964b7b62aa25fcafdd6a49da8d8d))
* **deps-dev:** bump vitest from 4.0.18 to 4.1.0 ([#1](https://github.com/furio-labs/furio-kit/issues/1)) ([7ce7556](https://github.com/furio-labs/furio-kit/commit/7ce755621cf351e478a3cab7cab23365bae2c3f5))
* **deps:** bump @tanstack/react-query from 5.90.21 to 5.91.2 ([#9](https://github.com/furio-labs/furio-kit/issues/9)) ([e8f5af7](https://github.com/furio-labs/furio-kit/commit/e8f5af71838d238d17ce8fbf7a18ab9628794403))
* **deps:** bump handlebars from 4.7.8 to 4.7.9 ([#13](https://github.com/furio-labs/furio-kit/issues/13)) ([b3faecc](https://github.com/furio-labs/furio-kit/commit/b3faecc9ec6fcf1755a62b0b3f732f94a8a2ace2))
* **deps:** bump next from 16.1.6 to 16.1.7 ([#4](https://github.com/furio-labs/furio-kit/issues/4)) ([095ea54](https://github.com/furio-labs/furio-kit/commit/095ea54df31cdee61b0ccf333eeeb53f94e412e0))
* **deps:** bump next from 16.1.6 to 16.2.0 ([#7](https://github.com/furio-labs/furio-kit/issues/7)) ([fdf52fb](https://github.com/furio-labs/furio-kit/commit/fdf52fba7e4f24a2297f56621810054a86b60391))
* **deps:** bump next from 16.2.1 to 16.2.3 ([#21](https://github.com/furio-labs/furio-kit/issues/21)) ([5dbd17d](https://github.com/furio-labs/furio-kit/commit/5dbd17d8e6c783caf34b5e5e79224642e33343e9))
* **deps:** bump zustand from 5.0.11 to 5.0.12 ([#11](https://github.com/furio-labs/furio-kit/issues/11)) ([233811c](https://github.com/furio-labs/furio-kit/commit/233811c3a677814ea2a725275511889af8f0c46f))
* **deps:** Update dependencies and enable React Compiler ([#15](https://github.com/furio-labs/furio-kit/issues/15)) ([6f0d817](https://github.com/furio-labs/furio-kit/commit/6f0d8170aa17ecccec08d3d9d95acf037d85da5b))


### Documentation

* add changelog and version system design spec ([15c2cec](https://github.com/furio-labs/furio-kit/commit/15c2cec302501dd63fcdf10458ff62e9f748c680))
* document release-please workflow and security commit convention ([59a8882](https://github.com/furio-labs/furio-kit/commit/59a888257fde14e38372d0e51cf0c8ad29fb367a))
* fix version bump table and add missing commit types ([e544ab7](https://github.com/furio-labs/furio-kit/commit/e544ab723a874820dfa2d20edf526a823dc3d43e))
