import { Response, NextFunction } from "../types/express"
import jwt from "jsonwebtoken"
import { IUserPayload, AuthenticatedRequest } from "../types/express"

const JWT_SECRET = process.env.JWT_SECRET || "dev-secret"

export function signToken(payload:IUserPayload) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn:"1d" })
}

export function requireAuth(
  req:AuthenticatedRequest,
  res:Response,
  next:NextFunction
){
  const header = req.headers.authorization
  if(!header)
    return res.status(401).json({ error:"Missing token" })

  try {
    const token = typeof header === 'string' ? header.replace("Bearer ","") : (header?.[0] ?? "")
    const data = jwt.verify(token, JWT_SECRET) as IUserPayload
    req.user = data
    next()
  } catch {
    return res.status(401).json({ error:"Invalid token" })
  }
}

export function authAdmin(
  req:AuthenticatedRequest,
  res:Response,
  next:NextFunction
){
  requireAuth(req,res,()=>{
    if(req.user?.role !== "ADMIN" && req.user?.role !== "SUPER_ADMIN")
      return res.status(403).json({ error:"Admin only" })
    next()
  })
}

export function authOrgMember(
  req:AuthenticatedRequest,
  res:Response,
  next:NextFunction
){
  requireAuth(req,res,()=>{
    // Allow both ADMIN and any authenticated user from the organization
    if(!req.user?.orgId)
      return res.status(403).json({ error:"Organization context required" })
    next()
  })
}
