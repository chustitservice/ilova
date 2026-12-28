import dns from 'node:dns';
import mongoose from 'mongoose';

/**
 * Ba'zi internet provayderlarining DNS'i Atlas manzillarini bermaydi yoki kechiktiradi.
 * DNS_SERVERS berilsa, SRV va host manzillari shu ochiq DNS orqali aniqlanadi.
 */
export async function connectDb() {
  // minPoolSize — ulanishlar oldindan ochiladi, birinchi so'rovlar TLS kutmaydi
  const opts = { serverSelectionTimeoutMS: 20000, minPoolSize: 5 };
  if (process.env.DNS_SERVERS) {
    const servers = process.env.DNS_SERVERS.split(',').map((s) => s.trim());
    dns.setServers(servers);
    const resolver = new dns.Resolver();
    resolver.setServers(servers);
    opts.lookup = (host, options, cb) => {
      if (typeof options === 'function') [cb, options] = [options, {}];
      resolver.resolve4(host, (err, addrs) => {
        if (err || !addrs?.length) return dns.lookup(host, options, cb);
        if (options?.all) cb(null, addrs.map((address) => ({ address, family: 4 })));
        else cb(null, addrs[0], 4);
      });
    };
  }
  await mongoose.connect(process.env.MONGODB_URI, opts);
  return mongoose.connection;
}
