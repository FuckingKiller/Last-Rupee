// Runtime geometry for the retained vehicle and prop library. The street
// network, locations, shoreline and routing live in ../drive/world.js.
import { Hash } from './util'
export const CURB=0.16
export const WATER_Y=-1.4
export const BEACH_Z=480
export const DOCK_X=320
export const groundY=(_x:number,_z:number)=>0
export interface Solid {
  x0:number
  z0:number
  x1:number
  z1:number
  h:number
  b:number
  round?:number
}
export const solids=new Hash<Solid>(20)
