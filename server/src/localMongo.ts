import {execFile} from 'node:child_process';
import {access,mkdir} from 'node:fs/promises';
import {constants} from 'node:fs';
import {connect} from 'node:net';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {promisify} from 'node:util';
import {MongoClient} from 'mongodb';

export const localDir = fileURLToPath(new URL('../.local/',import.meta.url));
const run = promisify(execFile);
const localUri = 'mongodb://127.0.0.1:27017';

async function isListening() {
  return new Promise<boolean>((resolve,reject)=>{
    const socket = connect(27017,'127.0.0.1');
    socket.once('connect',()=>{socket.destroy();resolve(true);});
    socket.once('error',(err:NodeJS.ErrnoException)=>err.code==='ECONNREFUSED' ? resolve(false) : reject(err));
  });
}

export async function prepareLocalMongo(uri:string) {
  if (!/^mongodb:\/\/(?:127\.0\.0\.1|localhost)(?::27017)?\/?$/.test(uri)) return false;
  const data = join(localDir,'data');
  if (!(await isListening())) {
    await mkdir(data,{recursive:true,mode:0o700});
    const bundled = join(localDir,'bin','mongod');
    const binary = await access(bundled,constants.X_OK).then(()=>bundled,()=>'mongod');
    try {
      await run(binary,['--dbpath',data,'--replSet','rs0','--bind_ip','127.0.0.1','--port','27017','--logpath',join(localDir,'mongodb.log'),'--logappend','--fork']);
    } catch(error) {
      if (!(await isListening())) throw new Error('Could not start local MongoDB. Install mongod or set MONGODB_URI to your Atlas connection string.',{cause:error});
    }
  }
  const direct = new MongoClient(localUri+'/?directConnection=true',{serverSelectionTimeoutMS:4000});
  try {
    const admin = direct.db('admin');
    const hello = await admin.command({hello:1});
    if (!hello.setName && !hello.isreplicaset && hello.msg!=='isdbgrid') throw new Error('The MongoDB service on port 27017 is standalone. Enable a replica set for PgPos transactions or set MONGODB_URI to Atlas.');
    if (hello.isreplicaset && !hello.setName) {
      const opts = await admin.command({getCmdLineOpts:1});
      if (opts.parsed?.storage?.dbPath!==data) throw new Error('Initialize the existing local replica set before starting PgPos.');
      try {await admin.command({replSetInitiate:{_id:'rs0',members:[{_id:0,host:'127.0.0.1:27017'}]}});}
      catch(error){if ((error as {codeName?:string}).codeName!=='AlreadyInitialized') throw error;}
    }
  } finally {await direct.close();}
  return true;
}
