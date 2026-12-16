const {getDefaultConfig} = require('expo/metro-config');
const https = require('node:https');
const {origin} = require('./api-origin.json');
const config = getDefaultConfig(__dirname);
const enhance = config.server.enhanceMiddleware;
config.server.enhanceMiddleware = (middleware, server) => {
  const next = enhance ? enhance(middleware, server) : middleware;
  return (req, res, done) => {
    if (!req.url.startsWith('/api/')) return next(req, res, done);
    const upstream = https.request(origin, {
      path: req.url.slice(4),
      method: req.method, headers: {...req.headers, host: new URL(origin).host},
    }, response => {
      res.writeHead(response.statusCode, response.headers);
      response.pipe(res);
    });
    upstream.on('error', () => { res.writeHead(502); res.end('Backend unavailable'); });
    req.pipe(upstream);
  };
};
module.exports = config;
