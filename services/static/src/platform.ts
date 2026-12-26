import { initializePlatform } from '@ermnvldmr/csr';

initializePlatform(() => window.matchMedia('(pointer: coarse) and (hover: none)').matches);
