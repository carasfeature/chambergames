import {initializeApp,getApps} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js';
import {getAuth,signInWithEmailAndPassword,signOut} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js';
import {FIREBASE} from '/shared/config.js';
const app=getApps().find(a=>a.name==='caption')||initializeApp(FIREBASE,'caption'),auth=getAuth(app);
const params=new URLSearchParams(location.search),next=params.get('next');
const needsDatabaseLogin=next==='/admin/subathon-wheel/';
const endpoint='https://chamber-production-counter.swer538.chatgpt.site/api/counter';
if(params.has('logout'))sessionStorage.removeItem('chamber-admin-token');
async function sharedLogin(data){const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'login',...data})});const result=await response.json();if(!response.ok)throw Error(result.error||'Sign-in failed.');sessionStorage.setItem('chamber-admin-token',result.token);}
const logoutReady=params.has('logout')?signOut(auth):Promise.resolve();
const email = document.getElementById('username');
if (needsDatabaseLogin) {
 document.getElementById('firebase-email').hidden = false;
 email.disabled = false;
 email.required = true;
 document.querySelector('.notice').textContent = 'Sign in with your Firebase admin email and password.';
}
document.getElementById('login').addEventListener('submit', async event => {
 event.preventDefault();
 const password = document.getElementById('password');
 const error = document.getElementById('error');
 const button = event.submitter;
 const name = needsDatabaseLogin ? email.value.trim() : 'Admin';
 button.disabled = true;
 error.textContent = '';
 try {
  await logoutReady;
  if (needsDatabaseLogin) {
   const credential = await signInWithEmailAndPassword(auth, name, password.value);
   const token = await credential.user.getIdTokenResult();
   if (token.claims.hoppersPlayer) {
    await signOut(auth);
    throw Error('Not an admin account');
   }
  } else {
   await sharedLogin({ name, password: password.value });
  }
  sessionStorage.setItem('chamber-admin-session', name);
  password.value = '';
  location.replace(['/admin/subathon-wheel/','/admin/subathon-counter/'].includes(next) ? next : '/admin/');
 } catch (cause) {
  error.textContent = needsDatabaseLogin
   ? 'Use your Firebase admin email and password for this private tool.'
   : (cause.message || 'Sign-in failed.');
  password.value = '';
  password.focus();
  button.disabled = false;
 }
});
