export interface WalletState {
  connected: boolean
  address: string | null
  shortAddress: string | null
}

type WalletCallback = (state: WalletState) => void

let state: WalletState = { connected: false, address: null, shortAddress: null }
const listeners: WalletCallback[] = []

function setState(s: WalletState) {
  state = s
  listeners.forEach(cb => cb(state))
}

function makeShort(addr: string): string {
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`
}

export function getWalletState(): WalletState {
  return state
}

export function onWalletChange(cb: WalletCallback): () => void {
  listeners.push(cb)
  cb(state)
  return () => {
    const i = listeners.indexOf(cb)
    if (i >= 0) listeners.splice(i, 1)
  }
}

export async function connectWallet(): Promise<string | null> {
  const eth = (window as any).ethereum
  if (!eth) {
    alert('No Web3 wallet detected.\nInstall MetaMask to save your history!')
    return null
  }
  try {
    const accounts: string[] = await eth.request({ method: 'eth_requestAccounts' })
    if (!accounts[0]) return null
    setState({ connected: true, address: accounts[0], shortAddress: makeShort(accounts[0]) })
    return accounts[0]
  } catch (e) {
    console.warn('Wallet connect declined', e)
    return null
  }
}

export function disconnectWallet(): void {
  setState({ connected: false, address: null, shortAddress: null })
}

/** Auto-reconnect if already authorized (no popup) */
export async function autoConnect(): Promise<void> {
  const eth = (window as any).ethereum
  if (!eth) return
  try {
    const accounts: string[] = await eth.request({ method: 'eth_accounts' })
    if (accounts[0]) {
      setState({ connected: true, address: accounts[0], shortAddress: makeShort(accounts[0]) })
    }
    eth.on('accountsChanged', (accs: string[]) => {
      if (accs[0]) setState({ connected: true, address: accs[0], shortAddress: makeShort(accs[0]) })
      else setState({ connected: false, address: null, shortAddress: null })
    })
  } catch (e) { /* ignore */ }
}
