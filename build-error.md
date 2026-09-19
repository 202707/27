code: 'EXTENDS_RESOLVE',
  cause: Error: Cannot find module 'expo/tsconfig.base/tsconfig.json'
  Require stack:

- /Users/2.o/businesskit/t3code-main/apps/mobile/tsconfig.json

  Internal Server Error

Code(13): Actual value for useContext(bk.app-context) can not be found, make sure some ancestor component has set a value using useContextProvider(). In the browser make sure that the context was used during SSR so its state was serialized.

    at createAndLogError (/Users/2.o/businesskit/node_modules/dist-dev/tsc-out/packages/qwik/src/core/util/log.js:67:54)
    at logErrorAndStop (/Users/2.o/businesskit/node_modules/dist-dev/tsc-out/packages/qwik/src/core/util/log.js:16:17)
    at qError (/Users/2.o/businesskit/node_modules/dist-dev/tsc-out/packages/qwik/src/core/error/error.js:93:12)
    at useContext (/Users/2.o/businesskit/node_modules/dist-dev/tsc-out/packages/qwik/src/core/use/use-context.js:211:11)
    at useAppContext (/Users/2.o/businesskit/src/lib/app-context.tsx:38:10)
    at qrl2.dashboard_component_wT823xaB6lw [as resolved] (/Users/2.o/businesskit/src/routes/dashboard/index.tsx:118:15)
    at qrl2.invokeApply (/Users/2.o/businesskit/node_modules/dist-dev/tsc-out/packages/qwik/src/core/use/use-core.js:68:26)
    at qrl2.invoke (/Users/2.o/businesskit/node_modules/dist-dev/tsc-out/packages/qwik/src/core/use/use-core.js:60:24)
    at /Users/2.o/businesskit/node_modules/dist-dev/tsc-out/packages/qwik/src/core/qrl/qrl-class.js:123:27
    at maybeThen (/Users/2.o/businesskit/node_modules/dist-dev/tsc-out/packages/qwik/src/core/util/promises.js:20:56)
(Error overlay failed to load)

code: 'MODULE_NOT_FOUND',
    requireStack: [
      '/Users/2.o/businesskit/t3code-main/.repos/alchemy-effect/website/tsconfig.json'
    ]
  },
  tsconfigFile: '/Users/2.o/businesskit/t3code-main/.repos/alchemy-effect/website/tsconfig.json'
}
[tsconfig-paths] An error occurred while parsing "/Users/2.o/businesskit/t3code-main/.repos/alchemy-effect/tsconfig.json". See below for details.
TSConfckParseError: parsing /Users/2.o/businesskit/t3code-main/.repos/alchemy-effect/submodules/distilled/packages/core/tsconfig.json failed: Error: ENOENT: no such file or directory, open '/Users/2.o/businesskit/t3code-main/.repos/alchemy-effect/submodules/distilled/packages/core/tsconfig.json'
    at file:///Users/2.o/businesskit/node_modules/tsconfck/src/parse.js:114:10 {
  code: 'PARSE_FILE',
  cause: Error: ENOENT: no such file or directory, open '/Users/2.o/businesskit/t3code-main/.repos/alchemy-effect/submodules/distilled/packages/core/tsconfig.json'
      at async open (node:internal/fs/promises:640:25)
      at async Object.readFile (node:internal/fs/promises:1290:14) {
    errno: -2,
    code: 'ENOENT',
    syscall: 'open',
    path: '/Users/2.o/businesskit/t3code-main/.repos/alchemy-effect/submodules/distilled/packages/core/tsconfig.json'
  },
  tsconfigFile: '/Users/2.o/businesskit/t3code-main/.repos/alchemy-effect/submodules/distilled/packages/core/tsconfig.json'
}
[tsconfig-paths] An error occurred while parsing "/Users/2.o/businesskit/t3code-main/.repos/alchemy-effect/packages/alchemy/tsconfig.json". See below for details.
TSConfckParseError: parsing /Users/2.o/businesskit/t3code-main/.repos/alchemy-effect/submodules/distilled/packages/core/tsconfig.json failed: Error: ENOENT: no such file or directory, open '/Users/2.o/businesskit/t3code-main/.repos/alchemy-effect/submodules/distilled/packages/core/tsconfig.json'
    at file:///Users/2.o/businesskit/node_modules/tsconfck/src/parse.js:114:10 {
  code: 'PARSE_FILE',
  cause: Error: ENOENT: no such file or directory, open '/Users/2.o/businesskit/t3code-main/.repos/alchemy-effect/submodules/distilled/packages/core/tsconfig.json'
      at async open (node:internal/fs/promises:640:25)
      at async Object.readFile (node:internal/fs/promises:1290:14) {
    errno: -2,
    code: 'ENOENT',
    syscall: 'open',
    path: '/Users/2.o/businesskit/t3code-main/.repos/alchemy-effect/submodules/distilled/packages/core/tsconfig.json'
  },
  tsconfigFile: '/Users/2.o/businesskit/t3code-main/.repos/alchemy-effect/submodules/distilled/packages/core/tsconfig.json'
}
[tsconfig-paths] An error occurred while parsing "/Users/2.o/businesskit/t3code-main/.repos/alchemy-effect/packages/pkg/tsconfig.json". See below for details.
TSConfckParseError: parsing /Users/2.o/businesskit/t3code-main/.repos/alchemy-effect/submodules/distilled/packages/github/tsconfig.json failed: Error: ENOENT: no such file or directory, open '/Users/2.o/businesskit/t3code-main/.repos/alchemy-effect/submodules/distilled/packages/github/tsconfig.json'
    at file:///Users/2.o/businesskit/node_modules/tsconfck/src/parse.js:114:10 {
  code: 'PARSE_FILE',
  cause: Error: ENOENT: no such file or directory, open '/Users/2.o/businesskit/t3code-main/.repos/alchemy-effect/submodules/distilled/packages/github/tsconfig.json'
      at async open (node:internal/fs/promises:640:25)
      at async Object.readFile (node:internal/fs/promises:1290:14) {
    errno: -2,
    code: 'ENOENT',
    syscall: 'open',
    path: '/Users/2.o/businesskit/t3code-main/.repos/alchemy-effect/submodules/distilled/packages/github/tsconfig.json'
  },
  tsconfigFile: '/Users/2.o/businesskit/t3code-main/.repos/alchemy-effect/submodules/distilled/packages/github/tsconfig.json'
}
[tsconfig-paths] An error occurred while parsing "/Users/2.o/businesskit/t3code-main/.repos/alchemy-effect/examples/cloudflare-vue/tsconfig.json". See below for details.
TSConfckParseError: failed to resolve "extends":"@tsconfig/node24/tsconfig.json" in /Users/2.o/businesskit/t3code-main/.repos/alchemy-effect/examples/cloudflare-vue/tsconfig.node.json
    at resolveExtends (file:///Users/2.o/businesskit/node_modules/tsconfck/src/parse.js:262:8)
    at parseExtends (file:///Users/2.o/businesskit/node_modules/tsconfck/src/parse.js:197:24)
    at file:///Users/2.o/businesskit/node_modules/tsconfck/src/parse.js:159:44
    at Array.map (<anonymous>)
    at parseReferences (file:///Users/2.o/businesskit/node_modules/tsconfck/src/parse.js:159:31)
    at async Promise.all (index 1)
    at async Module.parse (file:///Users/2.o/businesskit/node_modules/tsconfck/src/parse.js:54:4)
    at async Promise.all (index 70)
    at async BasicMinimalPluginContext.configResolved (file:///Users/2.o/businesskit/node_modules/vite-tsconfig-paths/dist/index.mjs:104:9)
    at async Promise.all (index 4) {
  code: 'EXTENDS_RESOLVE',
  cause: Error: Cannot find module '@tsconfig/node24/tsconfig.json/tsconfig.json'
  Require stack:

- /Users/2.o/businesskit/t3code-main/.repos/alchemy-effect/examples/cloudflare-vue/tsconfig.node.json
      at Module._resolveFilename (node:internal/modules/cjs/loader:1517:15)
      at wrapResolveFilename (node:internal/modules/cjs/loader:1071:27)
      at defaultResolve (node:internal/modules/cjs/loader:1152:20)
      at nextStep (node:internal/modules/customization_hooks:189:26)
      at De (file:///Users/2.o/businesskit/node_modules/@tailwindcss/node/dist/index.mjs:1:539)
      at nextStep (node:internal/modules/customization_hooks:189:26)
      at resolveWithHooks (node:internal/modules/customization_hooks:417:10)
      at resolveForCJSWithHooks (node:internal/modules/cjs/loader:1165:25)
      at require.resolve (node:internal/modules/helpers:171:31)
      at resolveExtends (file:///Users/2.o/businesskit/node_modules/tsconfck/src/parse.js:256:15) {
    code: 'MODULE_NOT_FOUND',
    requireStack: [
      '/Users/2.o/businesskit/t3code-main/.repos/alchemy-effect/examples/cloudflare-vue/tsconfig.node.json'
    ]
  },
  tsconfigFile: '/Users/2.o/businesskit/t3code-main/.repos/alchemy-effect/examples/cloudflare-vue/tsconfig.node.json'
}

  VITE v7.3.1   ssr   ready in 1352 ms
