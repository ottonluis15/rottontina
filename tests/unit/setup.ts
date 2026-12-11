import 'fake-indexeddb/auto';
import {vi} from 'vitest';
// Os serviços publicam eventos locais após a conclusão da transação.
vi.stubGlobal('window',new EventTarget());
