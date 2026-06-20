import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { projectsApi, commentsApi } from "@/lib/api/client"
import type { UpdateProjectDTO } from "@aprovavideo/shared-types"

export function useProject(id: string) {
  return useQuery({
    queryKey: ["project", id],
    queryFn:  async () => {
      const res = await projectsApi.get(id)
      return res.data.data
    },
    enabled: !!id,
  })
}

export function useProjectVersions(projectId: string) {
  return useQuery({
    queryKey: ["project-versions", projectId],
    queryFn:  async () => {
      const { videosApi } = await import("@/lib/api/client")
      const res = await videosApi.listVersions(projectId)
      return res.data.data
    },
    enabled: !!projectId,
  })
}

export function useProjectComments(projectId: string) {
  return useQuery({
    queryKey: ["project-comments", projectId],
    queryFn:  async () => {
      const res = await commentsApi.list(projectId)
      return res.data.data
    },
    enabled: !!projectId,
  })
}

export function useUpdateProject(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (dto: UpdateProjectDTO) => projectsApi.update(id, dto),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["project", id] })
      qc.invalidateQueries({ queryKey: ["projects"] })
      toast.success("Projeto atualizado")
    },
    onError: () => toast.error("Erro ao atualizar projeto"),
  })
}

export function useArchiveProject(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => projectsApi.archive(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["projects"] })
      toast.success("Projeto arquivado")
    },
    onError: () => toast.error("Erro ao arquivar projeto"),
  })
}

export function useRegenerateLink(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => projectsApi.regenerateLink(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["project", id] })
      toast.success("Novo link gerado!")
    },
    onError: () => toast.error("Erro ao gerar link"),
  })
}
