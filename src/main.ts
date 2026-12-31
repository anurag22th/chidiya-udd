import './style.css';
import { signIn } from './firebase';
import { showHome } from './ui/home';
import { showRoom } from './ui/room';
import { joinRoom } from './net/room';

const root = document.querySelector<HTMLElement>('#app')!;

async function enter(code: string) {
  history.replaceState(null, '', `#${code}`);
  showRoom(root, code, await signIn(), home);
}

function home() {
  history.replaceState(null, '', location.pathname);
  showHome(root, enter);
}

// A refresh goes straight back into the room in the address bar.
async function start() {
  const code = location.hash.slice(1);
  if (!code) return home();
  try {
    await joinRoom(code, await signIn(), sessionStorage.getItem('name') ?? '');
    enter(code);
  } catch {
    home();
  }
}

start();
