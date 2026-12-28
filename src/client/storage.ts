/** Pamięć telefonu. W trybie prywatnym zapis bywa zablokowany, wtedy gra działa bez pamiętania. */
function read(name: string): string | null {
  try {
    return localStorage.getItem(name)
  } catch {
    return null
  }
}

function write(name: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(name)
    else localStorage.setItem(name, value)
  } catch {
    // bez pamięci też da się grać
  }
}

// Nie crypto.randomUUID: przeglądarka daje je tylko przez https, a w domu gramy przez http.
function newKey() {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

let key: string | null = null

export const storage = {
  /** Tajny klucz tego telefonu, po nim serwer poznaje wracającego gracza. */
  get key(): string {
    key ??= read('gra.klucz')
    if (!key) {
      key = newKey()
      write('gra.klucz', key)
    }
    return key
  },
  get name() {
    return read('gra.imie') ?? ''
  },
  set name(value: string) {
    write('gra.imie', value)
  },
  get noAlcohol() {
    return read('gra.bezAlkoholu') === '1'
  },
  set noAlcohol(value: boolean) {
    write('gra.bezAlkoholu', value ? '1' : null)
  },
  /** Kod pokoju, w którym gracz ma miejsce. */
  get lastRoom() {
    return read('gra.pokoj')
  },
  set lastRoom(value: string | null) {
    write('gra.pokoj', value)
  },
}
