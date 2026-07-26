import { Dashboard } from './components/Dashboard'
import { Overlay } from './components/Overlay'

export const App = () => {
  const surface = new URLSearchParams(window.location.search).get('surface')
  return surface === 'overlay' ? <Overlay /> : <Dashboard />
}
