import './tokens.css';
import './base.css';
import './app.css';
import { showNotFoundIfUnknownPath } from './not-found.js';
import { initDock } from './dock.js';
import { createEchoform } from './echoform.js';

initDock();
if (!showNotFoundIfUnknownPath()) createEchoform();
