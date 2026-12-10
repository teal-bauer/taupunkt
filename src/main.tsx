import { render } from 'preact'
import { App } from './app'
import './index.css'
import { setUpPwa } from './ui/install'

setUpPwa()
const root = document.getElementById('app')
if (root) render(<App />, root)
