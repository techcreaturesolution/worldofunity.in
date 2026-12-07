import { useEffect, useState } from 'react';
import { api } from './api';
import type { Location } from './types';

/** Locations the signed-in staff member can use. */
export function useLocations(filter?: (l: Location) => boolean) {
  const [list, setList] = useState<Location[]>([]);
  useEffect(() => {
    api.get('/admin/inventory/locations').then((r) => setList(r.data.locations));
  }, []);
  return filter ? list.filter(filter) : list;
}
