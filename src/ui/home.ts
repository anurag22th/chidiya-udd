import { signIn } from '../firebase';
import { createRoom, joinRoom } from '../net/room';
import { h } from './dom';

export function showHome(root: HTMLElement, onEnter: (code: string) => void) {
  const name = h('input', { placeholder: 'Your name', maxLength: 20, value: sessionStorage.getItem('name') ?? '' });
  const size = h('select', {});
  for (let n = 2; n <= 10; n++) size.append(h('option', { value: String(n), textContent: `${n} players`, selected: n === 5 }));
  const code = h('input', { placeholder: 'Room code', maxLength: 5, autocapitalize: 'characters' });
  const error = h('p', { className: 'error' });

  async function enter(action: (uid: string, name: string) => Promise<string>) {
    error.textContent = '';
    const chosen = name.value.trim();
    if (!chosen) return void (error.textContent = 'Enter your name first.');
    sessionStorage.setItem('name', chosen);
    try {
      onEnter(await action(await signIn(), chosen));
    } catch (e) {
      error.textContent = e instanceof Error ? e.message : String(e);
    }
  }

  root.replaceChildren(
    h('h1', {}, 'Chidiya Udd 🐦'),
    name,
    h('section', {}, h('h2', {}, 'Create a room'), size,
      h('button', { onclick: () => enter((uid, n) => createRoom(uid, n, Number(size.value))) }, 'Create')),
    h('section', {}, h('h2', {}, 'Join a room'), code,
      h('button', {
        onclick: () => enter(async (uid, n) => {
          const room = code.value.trim().toUpperCase();
          if (!/^[A-Z0-9]{5}$/.test(room)) throw new Error('A room code has 5 letters and numbers.');
          await joinRoom(room, uid, n);
          return room;
        }),
      }, 'Join')),
    error,
  );
}
