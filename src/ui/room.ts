// The lobby, the game and the results, all redrawn from the room's data.
import { onValue } from 'firebase/database';
import { aliveIds, backToLobby, callCard, endGame, judgeRound, msUntilJudgeable, startGame, undoRound } from '../game/host';
import { leaderboard, NEVER_PRESSED } from '../game/rules';
import { drawCards, type Word } from '../game/words';
import { watchDwell, watchHold } from '../input/hold';
import { serverNow } from '../net/clock';
import { keepPresence, makeAdmin, replaceAdmin, reportLift, roomRef, setHolding, type Room } from '../net/room';
import { h } from './dom';

/** How long the admin may be disconnected (a refresh, say) before being replaced. */
const ADMIN_GRACE_MS = 6000;

export function showRoom(root: HTMLElement, code: string, uid: string, onGone: () => void) {
  let room: Room | undefined;
  let holding = false;
  let cards: Word[] = drawCards();
  let seenRound = '';
  let judgeTimer = 0;
  let revealTimer = 0;
  let adminTimer = 0;

  const banner = h('div', { className: 'banner' });
  const word = h('div', { className: 'word' });
  const controls = h('div', { className: 'controls' });
  const people = h('ul', { className: 'people' });
  root.replaceChildren(h('p', { className: 'code' }, 'Room code: ', h('strong', {}, code)), banner, word, controls, people);

  const me = () => room?.players?.[uid];
  const isAdmin = () => room?.meta.adminId === uid;
  const inRound = () => !!room?.round && !room.round.done && room.round.alive.includes(uid);
  /** Disconnected players are not waited for; the next word knocks them out. */
  const notReady = () =>
    aliveIds(room!).map((id) => room!.players![id]).filter((p) => p.online && !p.holding);
  const canCall = () => isAdmin() && room?.meta.status === 'playing' && (!room.round || !!room.round.done) && notReady().length === 0;

  const stopHold = watchHold((next) => {
    holding = next;
    if (!me()) return;
    if (!next && inRound()) reportLift(code, room!.round!.id, uid, serverNow());
    setHolding(code, uid, next);
  });

  const call = (index: number) => {
    if (!canCall()) return;
    callCard(code, room!, cards[index]);
    cards = drawCards();
  };
  const stopDwell = watchDwell((value) => call(Number(value)));

  function render() {
    if (!room) return;
    const { meta, round } = room;
    const players = Object.entries(room.players ?? {});
    const playing = meta.status === 'playing';
    const alive = !me()?.outAt;
    document.body.classList.toggle('playing', playing);

    // Banner and word.
    const revealed = !!round?.revealAt && serverNow() >= round.revealAt;
    const lostNow = playing || meta.status === 'ended' ? !alive : false;
    word.textContent = round?.revealAt ? (revealed ? round.label! : '…') : '';
    if (meta.status === 'lobby') {
      banner.textContent = `${players.length} of ${Object.keys(meta.slots).length} joined`;
    } else if (meta.status === 'ended') {
      banner.textContent = meta.winner ? `${room.players?.[meta.winner]?.name} wins!` : 'The bird flew away. Nobody wins.';
    } else if (lostNow) {
      banner.textContent = 'You lose! You can keep watching.';
    } else if (round && !round.done) {
      banner.textContent = holding ? 'Keep your finger down… or lift if it flies!' : 'Lifted';
    } else {
      banner.textContent = holding ? 'Ready. Wait for the word.' : 'Hold space, or keep the screen pressed';
    }

    // Controls.
    controls.replaceChildren();
    if (meta.status === 'lobby') {
      controls.append(
        isAdmin()
          ? h('button', { disabled: players.length < 2, onclick: () => startGame(code, room!) }, 'Start game')
          : h('p', {}, 'Waiting for the admin to start.'),
      );
    } else if (playing && isAdmin()) {
      if (!round || round.done) {
        const waiting = notReady().map((p) => p.name);
        controls.append(
          h('p', {}, waiting.length ? `Waiting for: ${waiting.join(', ')}` : 'Slide onto a card and rest to call it.'),
          h('div', { className: 'cards' }, ...cards.map((card, i) => {
            const element = h('div', { className: canCall() ? 'card' : 'card off' }, h('span', {}, card.hi), h('small', {}, card.en));
            if (canCall()) element.dataset.pick = String(i);
            // A spectating admin has nothing to hold down, so may simply click.
            if (!alive) element.onclick = () => call(i);
            return element;
          })),
          h('button', { onclick: () => endGame(code) }, 'End game'),
        );
        if (round?.done) controls.append(h('button', { onclick: () => undoRound(code, room!) }, 'Undo last round'));
      }
    } else if (meta.status === 'ended') {
      const board = leaderboard(
        players.map(([id, p]) => ({ id, name: p.name, outAt: p.outAt })),
        meta.startedAt!, meta.endedAt!, meta.winner ?? undefined,
      );
      controls.append(
        h('div', { className: meta.winner ? 'bird wins' : 'bird away' }, '🐦'),
        h('ol', {}, ...board.map((s) => h('li', {}, `${s.name}${s.winner ? ' 🐦' : ''} : ${(s.survivedMs / 1000).toFixed(1)}s`))),
      );
      if (isAdmin()) {
        controls.append(h('button', { onclick: () => backToLobby(code) }, 'Play again'));
        if (round?.done) controls.append(h('button', { onclick: () => undoRound(code, room!) }, 'Undo last round'));
      }
    }

    // Who is here.
    const between = !round || !!round.done;
    people.replaceChildren(...players.map(([id, p]) =>
      h('li', { className: [p.outAt && meta.status !== 'lobby' && 'out', !p.online && 'offline'].filter(Boolean).join(' ') },
        `${p.holding ? '👇' : '✋'} ${p.name}${id === uid ? ' (you)' : ''}${id === meta.adminId ? ' 👑' : ''}`,
        isAdmin() && id !== uid && p.online && between
          && h('button', { onclick: () => makeAdmin(code, id) }, 'Make admin'),
      )));
  }

  function onRoom(next: Room) {
    room = next;
    const { meta, round } = next;

    if (round && !round.done && round.id !== seenRound) {
      seenRound = round.id;
      // Not pressing when the word is called is a false start.
      if (round.alive.includes(uid) && !holding && !next.lifts?.[round.id]?.[uid]) {
        reportLift(code, round.id, uid, NEVER_PRESSED);
      }
    }

    clearTimeout(revealTimer);
    if (round?.revealAt && serverNow() < round.revealAt) {
      revealTimer = window.setTimeout(render, round.revealAt - serverNow());
    }

    clearTimeout(judgeTimer);
    if (isAdmin() && meta.status === 'playing' && round && !round.done && round.revealAt) {
      judgeTimer = window.setTimeout(() => judgeRound(code, room!), msUntilJudgeable(next));
    }

    const adminOnline = next.players?.[meta.adminId]?.online;
    if (adminOnline) {
      clearTimeout(adminTimer);
      adminTimer = 0;
    } else if (!adminTimer) {
      adminTimer = window.setTimeout(() => replaceAdmin(code, room!), ADMIN_GRACE_MS);
    }
    render();
  }

  const stopPresence = keepPresence(code, uid);
  const stopRoom = onValue(roomRef(code), (snap) => {
    if (snap.val()?.meta) return onRoom(snap.val());
    stop();
    onGone();
  });

  function stop() {
    [stopHold, stopDwell, stopPresence, stopRoom].forEach((s) => s());
    [judgeTimer, revealTimer, adminTimer].forEach(clearTimeout);
  }
}
