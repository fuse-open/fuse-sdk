<p align="center"><a href="https://fuseopen.com"><img src="https://github.com/fuse-open/fuse-sdk/raw/8e2179ce599bb5db81db3841a472e8b298019029/img/fuseopen.png" alt="Fuse Open" width="300" /></a></p>
<p align="center"><em>Build beautiful, high-performance iOS and Android apps with a single codebase.</em></p>

<p align="center">
<a href="https://github.com/fuse-open/fuse-sdk/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/fuse-open/fuse-sdk/ci.yml?branch=master&amp;style=flat-square" alt="CI status"></a>
<a href="https://www.npmjs.com/package/fuse-sdk"><img src="https://img.shields.io/npm/v/fuse-sdk.svg?style=flat-square" alt="NPM package"></a>
<a href="https://www.npmjs.com/package/fuse-sdk"><img src="https://img.shields.io/npm/v/fuse-sdk/beta.svg?style=flat-square" alt="NPM beta"></a>
<a href="https://fusecommunity.slack.com/"><img src="https://img.shields.io/badge/chat-on slack-blue.svg?style=flat-square" alt="Slack"></a>
<a href="https://opencollective.com/fuse-open"><img src="https://opencollective.com/fuse-open/all/badge.svg?label=financial+contributors&amp;style=flat-square" alt="Financial Contributors on Open Collective"></a>
<a href="LICENSE.txt"><img src="https://img.shields.io/github/license/fuse-open/fuse-sdk.svg?style=flat-square" alt="License: MIT"></a>
</p>

<p align="center">
<img src="https://img.shields.io/badge/user experience-impressive-7F5AB6?style=flat-square" alt="User experience">
<img src="https://img.shields.io/badge/performance-excellent-7F5AB6?style=flat-square" alt="Performance">
<img src="https://img.shields.io/badge/supported platforms-Android | iOS | macOS | Linux | Windows-7F5AB6?style=flat-square" alt="Supported platforms">
</p>

---

<p align="center">
<a href="https://www.npmjs.com/package/fuse-sdk"><img src="https://github.com/fuse-open/fuse-sdk/raw/8e2179ce599bb5db81db3841a472e8b298019029/img/fuse_sdk.png" alt="Fuse SDK" width="222" /></a>
<a href="https://www.npmjs.com/package/@fuse-open/fuselibs"><img src="https://github.com/fuse-open/fuse-sdk/raw/8e2179ce599bb5db81db3841a472e8b298019029/img/fuselibs.png" alt="Fuselibs" width="222" /></a>
<a href="https://www.npmjs.com/package/@fuse-open/uno"><img src="https://github.com/fuse-open/fuse-sdk/raw/8e2179ce599bb5db81db3841a472e8b298019029/img/uno.png" alt="Uno" width="222" /></a>
</p>

---

Fuse SDK is a set of open-source tools and libraries for cross-platform mobile app development.

Build user interfaces using the easy to learn [UX markup language](https://fuseopen.com/docs/ux-markup/ux-markup.html), and add [JavaScript or TypeScript](https://fuseopen.com/docs/fusejs/fusejs.html) for business logic. UX markup is a declarative, XML based language for expressing user interfaces, layout, effects and motion, where animation is a first class citizen, and where you can easily produce advanced visuals and user interfaces.

Access lower level features via the very powerful [Uno programming language](https://fuseopen.com/docs/uno/uno-lang). This is a modern, C#-like language where you can seamlessly access any native API in Java, Objective-C and C/C++, implement new Fuse components, or just write some superfast code. Uno is optimized for performance and portability, compiles down to native C++, and is one of the fastest and most versatile programming languages around. The UI-engine and most run-time features in Fuse are implemented in Uno.

For rapid development, you can even build and test apps directly on your development machine. Fuse apps run on Linux, Mac and Windows, in addition to Android and iOS.

There's also a visual tool suite called [fuse X](https://fuse-x.com), based on Fuse SDK, offering powerful app creation tools, realtime preview (hot reload) and more, available for macOS and Windows.

## Get started

```shell
npx fuse-sdk@beta create my-app      # or: npm install -g fuse-sdk@beta, then fuse create my-app
cd my-app
npx fuse doctor                      # check that the tools the build needs are installed
npx fuse preview android-emu         # or ios-sim on a Mac
```

`fuse create` makes a new app with Fuse SDK installed in it. `--template example` makes one with pages that show animation, TypeScript and effects.

## Install

To add Fuse SDK to an existing app:

```shell
npm install --save-dev fuse-sdk@beta
```

This installs Fuse SDK into your project: [`uno`](https://github.com/fuse-open/uno), [the Fuse libraries](https://github.com/fuse-open/fuselibs) and [`fuse-preview`](https://github.com/fuse-open/fuse-preview), in versions that are tested together, and the `fuse` command. In the project, run it with `npx fuse` (only once fuse-sdk is installed: otherwise npx downloads an unrelated npm package named `fuse`), or install the SDK globally (`npm install -g fuse-sdk@beta`) to run `fuse` anywhere.

Fuse SDK needs [Node.js](https://nodejs.org) 18 or later and the [.NET](https://dotnet.microsoft.com/download) runtime 10 or later. Building for Android needs the Android SDK and a JDK (as installed by Android Studio); building for iOS needs a Mac with Xcode.

Fuse SDK 3.0 is in beta, so its releases are tagged `@beta` on npm.

## The `fuse` command

```shell
fuse create my-app                # new app in my-app/ (--template example for a showcase)
fuse doctor                       # check Node.js, .NET, the Android SDK, the JDK and Xcode
fuse preview android ios-sim      # build, install and live-update the app on Android and the iOS simulator
fuse build android --run          # build the app and start it
fuse test dotnet                  # run unit tests
fuse help                         # all commands
fuse help build                   # help for one command
fuse --version                    # versions of the SDK and its tools
```

`fuse` runs `fuse-preview` for `preview` and the commands that look inside a running preview (`tree`, `inspect`, `js`, `stats`, `design`, `highlight`, `lsp`, ...), and `uno` for building (`build`, `test`, `clean`, `create`, ...). Their arguments are the same as in [uno](https://github.com/fuse-open/uno) and [fuse-preview](https://github.com/fuse-open/fuse-preview). `fuse uno ...` and `fuse fuse-preview ...` run either tool directly, and the `uno` command is still installed too.

## Learn more

More about building apps with Fuse:

* Check out the [official documentation](https://fuseopen.com/docs), [examples](https://fuseopen.com/examples/) and [source code](https://github.com/fuse-open).

* Come chat with us on [Slack](https://fusecommunity.slack.com/) and join the [forums](https://forums.fusetools.com/).

* The old, but still useful [YouTube playlist](https://www.youtube.com/playlist?list=PLdlqWm6b-XALJgM3fGa4q95Yipsgb8Q1o).

## Contributors

### Code Contributors

This project exists thanks to all the people who contribute. [[Contribute](CONTRIBUTING.md)]
<a href="https://github.com/fuse-open/fuse-sdk/graphs/contributors"><img src="https://opencollective.com/fuse-open/contributors.svg?width=890&button=false" /></a>

### Financial Contributors

Become a financial contributor and help us sustain our community. [[Contribute](https://opencollective.com/fuse-open/contribute)]

#### Individuals

<a href="https://opencollective.com/fuse-open"><img src="https://opencollective.com/fuse-open/individuals.svg?width=890"></a>

#### Organizations

Support this project with your organization. Your logo will show up here with a link to your website. [[Contribute](https://opencollective.com/fuse-open/contribute)]

<a href="https://opencollective.com/fuse-open/organization/0/website"><img src="https://opencollective.com/fuse-open/organization/0/avatar.svg"></a>
<a href="https://opencollective.com/fuse-open/organization/1/website"><img src="https://opencollective.com/fuse-open/organization/1/avatar.svg"></a>
<a href="https://opencollective.com/fuse-open/organization/2/website"><img src="https://opencollective.com/fuse-open/organization/2/avatar.svg"></a>
<a href="https://opencollective.com/fuse-open/organization/3/website"><img src="https://opencollective.com/fuse-open/organization/3/avatar.svg"></a>
<a href="https://opencollective.com/fuse-open/organization/4/website"><img src="https://opencollective.com/fuse-open/organization/4/avatar.svg"></a>
<a href="https://opencollective.com/fuse-open/organization/5/website"><img src="https://opencollective.com/fuse-open/organization/5/avatar.svg"></a>
<a href="https://opencollective.com/fuse-open/organization/6/website"><img src="https://opencollective.com/fuse-open/organization/6/avatar.svg"></a>
<a href="https://opencollective.com/fuse-open/organization/7/website"><img src="https://opencollective.com/fuse-open/organization/7/avatar.svg"></a>
<a href="https://opencollective.com/fuse-open/organization/8/website"><img src="https://opencollective.com/fuse-open/organization/8/avatar.svg"></a>
<a href="https://opencollective.com/fuse-open/organization/9/website"><img src="https://opencollective.com/fuse-open/organization/9/avatar.svg"></a>
