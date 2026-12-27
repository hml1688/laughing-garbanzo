import { floorMap } from './mosaic'
self.onmessage = ({ data }) => {
  const result = floorMap(data)
  self.postMessage(result, [result.buffer])
}
