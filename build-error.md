[plugin vite-plugin-qwik-city-static-generate]
==============================================

Note: Make sure that you are serving the built files with proper cache headers.
See <https://qwik.dev/docs/deployments/#cache-headers> for more information
==============================================

/Users/2.o/businesskit/src/components/CategorySidebar.tsx
  1:1  warning  Unused eslint-disable directive (no problems were reported from 'no-empty')
  1:1  warning  Unused eslint-disable directive (no problems were reported from 'prefer-const')

/Users/2.o/businesskit/src/components/LinkModal.tsx
    1:1   warning  Unused eslint-disable directive (no problems were reported from 'no-empty')
  424:17  warning  Missing "width" or "height" attribute.
For performance reasons, always provide width and height attributes for <img> elements, it will prevent layout shifts, boosting performance and UX  qwik/jsx-img

/Users/2.o/businesskit/src/components/PageTypesModal.tsx
  1:1  warning  Unused eslint-disable directive (no problems were reported from 'no-empty')

/Users/2.o/businesskit/src/components/SeoSettingsModal.tsx
  156:19  warning  Missing "width" or "height" attribute.
For performance reasons, always provide width and height attributes for <img> elements, it will prevent layout shifts, boosting performance and UX  qwik/jsx-img

/Users/2.o/businesskit/src/components/app/AppSidebar.tsx
    1:1   warning  Unused eslint-disable directive (no problems were reported from 'no-empty')
    1:1   warning  Unused eslint-disable directive (no problems were reported from 'prefer-const')
  305:43  warning  Missing "width" or "height" attribute.
For performance reasons, always provide width and height attributes for <img> elements, it will prevent layout shifts, boosting performance and UX  qwik/jsx-img

/Users/2.o/businesskit/src/routes/dashboard/c/[category]/index.tsx
  89:3  warning  useVisibleTask$() runs eagerly and blocks the main thread, preventing user interaction until the task is finished. Consider using useTask$(), useOn(), useOnDocument(), or useOnWindow() instead. If you have to use a useVisibleTask$(), you can disable the warning with a '// eslint-disable-next-line qwik/no-use-visible-task' comment  qwik/no-use-visible-task

/Users/2.o/businesskit/src/routes/dashboard/index.tsx
   1:1  warning  Unused eslint-disable directive (no problems were reported from 'no-empty')
  42:3  warning  useVisibleTask$() runs eagerly and blocks the main thread, preventing user interaction until the task is finished. Consider using useTask$(), useOn(), useOnDocument(), or useOnWindow() instead. If you have to use a useVisibleTask$(), you can disable the warning with a '// eslint-disable-next-line qwik/no-use-visible-task' comment  qwik/no-use-visible-task

/Users/2.o/businesskit/src/routes/dashboard/settings/profile/index.tsx
   72:3   warning  useVisibleTask$() runs eagerly and blocks the main thread, preventing user interaction until the task is finished. Consider using useTask$(), useOn(), useOnDocument(), or useOnWindow() instead. If you have to use a useVisibleTask$(), you can disable the warning with a '// eslint-disable-next-line qwik/no-use-visible-task' comment  qwik/no-use-visible-task
  215:52  warning  Missing "width" or "height" attribute.
For performance reasons, always provide width and height attributes for <img> elements, it will prevent layout shifts, boosting performance and UX                                                                                                                                                    qwik/jsx-img
  383:44  warning  Missing "width" or "height" attribute.
For performance reasons, always provide width and height attributes for <img> elements, it will prevent layout shifts, boosting performance and UX                                                                                                                                                    qwik/jsx-img

/Users/2.o/businesskit/src/routes/index.tsx
  15:3  warning  useVisibleTask$() runs eagerly and blocks the main thread, preventing user interaction until the task is finished. Consider using useTask$(), useOn(), useOnDocument(), or useOnWindow() instead. If you have to use a useVisibleTask$(), you can disable the warning with a '// eslint-disable-next-line qwik/no-use-visible-task' comment  qwik/no-use-visible-task

/Users/2.o/businesskit/src/routes/layout.tsx
  115:3  warning  useVisibleTask$() runs eagerly and blocks the main thread, preventing user interaction until the task is finished. Consider using useTask$(), useOn(), useOnDocument(), or useOnWindow() instead. If you have to use a useVisibleTask$(), you can disable the warning with a '// eslint-disable-next-line qwik/no-use-visible-task' comment  qwik/no-use-visible-task
  141:3  warning  useVisibleTask$() runs eagerly and blocks the main thread, preventing user interaction until the task is finished. Consider using useTask$(), useOn(), useOnDocument(), or useOnWindow() instead. If you have to use a useVisibleTask$(), you can disable the warning with a '// eslint-disable-next-line qwik/no-use-visible-task' comment  qwik/no-use-visible-task
  158:3  warning  useVisibleTask$() runs eagerly and blocks the main thread, preventing user interaction until the task is finished. Consider using useTask$(), useOn(), useOnDocument(), or useOnWindow() instead. If you have to use a useVisibleTask$(), you can disable the warning with a '// eslint-disable-next-line qwik/no-use-visible-task' comment  qwik/no-use-visible-task

/Users/2.o/businesskit/src/routes/login/index.tsx
  29:3  warning  useVisibleTask$() runs eagerly and blocks the main thread, preventing user interaction until the task is finished. Consider using useTask$(), useOn(), useOnDocument(), or useOnWindow() instead. If you have to use a useVisibleTask$(), you can disable the warning with a '// eslint-disable-next-line qwik/no-use-visible-task' comment  qwik/no-use-visible-task

✖ 20 problems (0 errors, 20 warnings)
  0 errors and 7 warnings potentially fixable with the `--fix` option.

warning: unused import: `super::Migration`
 --> src/db/schema/links.rs:2:5
  |
2 | use super::Migration;
  |     ^^^^^^^^^^^^^^^^
  |
  = note: `#[warn(unused_imports)]` (part of `#[warn(unused)]`) on by default
