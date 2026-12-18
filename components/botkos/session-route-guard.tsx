"use client"

import { useConvexAuth } from "@convex-dev/auth/react"
import { useQuery } from "convex/react"
import { usePathname, useRouter } from "next/navigation"
import { useEffect } from "react"
import { api } from "@/convex/_generated/api"

const isEntryRoute = (pathname: string) =>
  pathname === "/login"

const isDashboardRoute = (pathname: string) =>
  pathname === "/dashboard" || pathname.startsWith("/dashboard/")

const isAdminRoute = (pathname: string) =>
  pathname === "/admin" || pathname.startsWith("/admin/")

const isPublicPropertyRoute = (pathname: string) =>
  /^\/[^/]+\/(daftar|bayar)(\/|$)/.test(pathname)

export function SessionRouteGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const { isAuthenticated, isLoading } = useConvexAuth()
  const role = useQuery(
    api.owners.getCurrentRole,
    isAuthenticated ? {} : "skip"
  )

  useEffect(() => {
    if (isLoading || !isAuthenticated || role === undefined) return
    if (isPublicPropertyRoute(pathname)) return

    const destination = role === "admin" ? "/admin" : "/dashboard"
    const shouldLeaveEntryRoute = isEntryRoute(pathname)
    const adminOnOwnerRoute =
      role === "admin" && isDashboardRoute(pathname)
    const ownerOnAdminRoute = role !== "admin" && isAdminRoute(pathname)

    if (shouldLeaveEntryRoute || adminOnOwnerRoute || ownerOnAdminRoute) {
      router.replace(destination)
    }
  }, [isAuthenticated, isLoading, pathname, role, router])

  return <>{children}</>
}
