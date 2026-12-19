// The query gives the 404 plug its own tree-shaken copy, so /projects does not also download the plug.
declare module '@lucasmarkes/hairline?plug' {
  export * from '@lucasmarkes/hairline';
}
