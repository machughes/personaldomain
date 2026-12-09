// The one place that imports every config file. Browser (via Vite) and Node
// scripts (via tsx) both load data through here, then validate it.
import type { RawGameData } from './dataTypes';
export { DATA_FILES } from './dataTypes';
import balance from '../data/balance.json';
import properties from '../data/properties.json';
import neighborhoods from '../data/neighborhoods.json';
import traits from '../data/traits.json';
import archetypes from '../data/tenantArchetypes.json';
import events from '../data/events.json';
import services from '../data/services.json';
import names from '../data/names.json';
import reports from '../data/reports.json';
import seasons from '../data/seasons.json';
import applicants from '../data/applicants.json';

export const rawData: RawGameData = {
  balance,
  properties,
  neighborhoods,
  traits,
  archetypes,
  events,
  services,
  names,
  reports,
  seasons,
  applicants,
};
