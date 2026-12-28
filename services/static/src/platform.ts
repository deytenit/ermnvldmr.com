import { initializePlatform } from '@ermnvldmr/render/csr';

initializePlatform(() => window.matchMedia('(pointer: coarse) and (hover: none)').matches);
