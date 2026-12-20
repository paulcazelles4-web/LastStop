import './ui/styles.css';
import { Game } from './game/Game';

const canvas = document.getElementById('view') as HTMLCanvasElement;
const ui = document.getElementById('ui') as HTMLElement;

function showFatal(msg: string): void {
  ui.innerHTML = `<div class="modal"><div class="panel"><h2>Cannot start</h2><p class="sub">${msg}</p></div></div>`;
}

try {
  const game = new Game(canvas, ui);
  void game.boot();
} catch (e) {
  console.error(e);
  showFatal('LAST STOP needs a browser with WebGL 2 enabled (recent Chrome, Edge, Firefox or Safari).');
}
