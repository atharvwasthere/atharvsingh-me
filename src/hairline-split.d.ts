// The query gives the 404 plug its own tree-shaken copy, so /projects does not also download the plug.
declare module '@lucasmarkes/hairline?plug' {
  export * from '@lucasmarkes/hairline';
}

// The /working-with-me wall's seven figures get their own copy the same way.
declare module '@lucasmarkes/hairline?wall' {
  export * from '@lucasmarkes/hairline';
}
