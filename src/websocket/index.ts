import {Server} from "socket.io"
import { Server as httpServer } from "http"
import { ENV } from "../config/env"

export const initSocket=(server:httpServer)=>{
    const io=new Server(server,{
        cors:{
           origin: ENV.CLIENT_URL,
    credentials: true,
        }
    })
    return io
}