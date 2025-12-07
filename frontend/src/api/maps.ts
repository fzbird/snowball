import api from './index'

export type SceneType = 'grassland' | 'desert' | 'snow' | 'city'

export interface Map {
  id: number
  name: string
  description?: string
  width: number
  height: number
  scene_type: SceneType
  obstacle_count: number
  obstacle_size_factor: number
  obstacle_min_size: number
  obstacle_max_size: number
  spawn_points?: Array<{ x: number; y: number; team_id?: number }>
  obstacles?: Array<{
    x: number
    y: number
    width?: number
    height?: number
    type?: string
    size?: number
    color?: string
    alpha?: number
  }>
}

const fetchMaps = async (): Promise<Map[]> => {
  const response = await api.get<Map[]>('/maps')
  return response.data
}

const fetchMap = async (mapId: number): Promise<Map> => {
  const response = await api.get<Map>(`/maps/${mapId}`)
  return response.data
}

export const getMaps = fetchMaps
export const getMap = fetchMap
export default {
  getMaps,
  getMap
}
