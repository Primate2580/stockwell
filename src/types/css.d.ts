// Lets TypeScript accept side-effect imports of plain CSS files, e.g. `import "./globals.css"`.
// Newer TypeScript versions (and editors that bundle them) report error 2882 for these otherwise.
declare module "*.css";
