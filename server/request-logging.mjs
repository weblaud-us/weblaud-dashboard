import morgan from "morgan";

// The React Router production server uses Morgan's `tiny` format.
morgan.token("url", (request) => {
  const url = request.originalUrl ?? request.url;
  if (!url || !/^\/portal\/pay\//i.test(url)) return url;
  return url.split(/[?#]/, 1)[0].replace(/^(\/portal\/pay\/[^/]+\/)[^/]+/i, "$1[redacted]");
});
