// Boot: load and validate config data, then start the UI.
// Loading saves joins this in Milestone 3.
import { rawData } from './engine/rawData';
import { loadGameData } from './engine/validate';
import { renderBootScreen, renderDataErrors } from './ui/app';
import './ui/styles.css';

const root = document.getElementById('app');
if (!root) throw new Error('Missing #app element');

const result = loadGameData(rawData);
if (result.ok) {
  renderBootScreen(root, result.data);
  console.info('Landlord Tycoon: all data files loaded and valid.');
} else {
  renderDataErrors(root, result.errors);
  console.error(`Landlord Tycoon: ${result.errors.length} data error(s)`, result.errors);
}
