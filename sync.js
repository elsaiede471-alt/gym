import config from './firebase-config.js';
const KEYS=['gymlog','gymdone','gymsets','gymreps','gymrest','gymplan'],V='https://www.gstatic.com/firebasejs/13.5.1/';
const btn=document.querySelector('#login'),who=document.querySelector('#who');
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
const raw=Storage.prototype.setItem;
const meta=()=>JSON.parse(localStorage.getItem('gymsync')||'{}'),save=m=>raw.call(localStorage,'gymsync',JSON.stringify(m));
const local=()=>Object.fromEntries(KEYS.map(k=>[k,localStorage.getItem(k)]).filter(([,v])=>v!==null));
let push=null,timer;
Storage.prototype.setItem=function(k,v){
  raw.call(this,k,v);
  if(this===localStorage&&KEYS.includes(k)){save({...meta(),dirty:true});clearTimeout(timer);timer=setTimeout(()=>push&&push(),1500)}
};
function apply(data){
  const before=JSON.stringify(local());
  KEYS.forEach(k=>k in data?raw.call(localStorage,k,data[k]):localStorage.removeItem(k));
  return before!==JSON.stringify(local());
}
function merge(cloud){
  const mine=local(),rows=new Map([...JSON.parse(cloud.gymlog||'[]'),...JSON.parse(mine.gymlog||'[]')].map(r=>[r.id,r]));
  return {...cloud,...mine,gymlog:JSON.stringify([...rows.values()])};
}
async function start(){
  if(!config.apiKey){btn.onclick=()=>who.textContent='لسه محتاج تحط إعدادات Firebase (شوف ملف الخطوات).';return}
  const [{initializeApp},A,F]=await Promise.all(['app','auth','firestore'].map(n=>import(V+'firebase-'+n+'.js')));
  const app=initializeApp(config),auth=A.getAuth(app),db=F.getFirestore(app);
  let user=null;
  async function upload(){
    const at=Date.now();await F.setDoc(F.doc(db,'users',user.uid),{data:local(),at});
    save({uid:user.uid,at,dirty:false});who.textContent='متزامن ✓ '+user.email;
  }
  async function sync(){
    const snap=await F.getDoc(F.doc(db,'users',user.uid)),cloud=snap.exists()?snap.data():null,m=meta();
    let changed=false;
    if(m.uid&&m.uid!==user.uid){changed=apply(cloud?cloud.data:{});save({uid:user.uid,at:cloud?cloud.at:0})}
    else if(!cloud)await upload();
    else if(!m.uid||(m.dirty&&cloud.at>m.at)){changed=apply(merge(cloud.data));await upload()}
    else if(cloud.at>m.at){changed=apply(cloud.data);save({uid:user.uid,at:cloud.at})}
    else if(m.dirty)await upload();
    if(changed)location.reload();else who.textContent='متزامن ✓ '+user.email;
  }
  const fail=()=>who.textContent='المزامنة مانفعتش. بياناتك لسه على الموبايل.';
  push=()=>user&&upload().catch(fail);
  A.onAuthStateChanged(auth,u=>{user=u;btn.textContent=u?'خروج':'ادخل بحساب جوجل';who.textContent='';if(u)sync().catch(fail)});
  btn.onclick=()=>user?A.signOut(auth):A.signInWithPopup(auth,new A.GoogleAuthProvider()).catch(()=>who.textContent='تسجيل الدخول مانفعش. جرّب تاني.');
  addEventListener('online',()=>user&&sync().catch(fail));
}
start().catch(()=>who.textContent='مفيش نت للمزامنة دلوقتي.');
