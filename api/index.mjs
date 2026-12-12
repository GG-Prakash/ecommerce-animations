// Vercel serverless function: every page and recorded theme request goes through the same handler as `npm start`.
// Static files (images, video, fonts, JS, CSS) are served by Vercel from public/, built by tools/build_vercel.mjs.
export { handler as default } from '../serve.mjs';
