const {getDefaultConfig} = require('expo/metro-config');
const http = require('node:http');
const config = getDefaultConfig(__dirname);
const enhance = config.server.enhanceMiddleware;
config.server.enhanceMiddleware = (middleware, server) => {
  const next = enhance ? enhance(middleware, server) : middleware;
  return (req, res, done) => {
    if (!req.url.startsWith('/api/')) return next(req, res, done);
    const upstream = http.request({
      hostname: '127.0.0.1', port: 4000, path: req.url.slice(4),
      method: req.method, headers: req.headers,
    }, response => {
      res.writeHead(response.statusCode, response.headers);
      response.pipe(res);
    });
    upstream.on('error', () => { res.writeHead(502); res.end('Backend unavailable'); });
    req.pipe(upstream);
  };
};
module.exports = config;
