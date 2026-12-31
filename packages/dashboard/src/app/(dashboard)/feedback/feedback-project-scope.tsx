import { Layers3 } from 'lucide-react'
import { CustomSelect } from '@/components/ui/custom-select'
import { DEFAULT_PROJECT_ICON } from '@/lib/project-icons'
import { ProjectScopeButton } from './feedback-ui'

interface ProjectScopeOption {
  id: string
  name: string
  settings?: { icon?: string } | null
}

export function FeedbackProjectScope({
  projects,
  selectedProjectId,
  showingAllProjects,
  onSelect,
}: {
  projects: ProjectScopeOption[]
  selectedProjectId: string
  showingAllProjects: boolean
  onSelect: (projectId: string) => void
}) {
  if (projects.length === 0) return null

  if (projects.length > 4) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-2.5">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
            <Layers3 className="h-3.5 w-3.5" />
            Project
          </span>
          <CustomSelect
            value={showingAllProjects ? 'all' : selectedProjectId}
            onChange={onSelect}
            ariaLabel="Filter by project"
            size="sm"
            className="w-auto min-w-[180px] max-w-[260px]"
            triggerClassName="font-medium"
            options={[
              { value: 'all', label: `All projects (${projects.length})` },
              ...projects.map((project) => ({
                value: project.id,
                label: project.name,
              })),
            ]}
          />
        </div>
        <p className="text-[11px] text-muted-foreground">
          {showingAllProjects ? `Showing all ${projects.length} projects` : 'Scoped to selected project'}
        </p>
      </div>
    )
  }

  return (
    <div className="border-t border-border/70 pt-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <ProjectScopeButton
            active={showingAllProjects}
            onClick={() => onSelect('all')}
            icon={<Layers3 className="h-3.5 w-3.5" />}
          >
            All projects
          </ProjectScopeButton>
          {projects.map((project) => (
            <ProjectScopeButton
              key={project.id}
              active={selectedProjectId === project.id}
              onClick={() => onSelect(project.id)}
              icon={<span aria-hidden="true" className="text-sm leading-none">{project.settings?.icon || DEFAULT_PROJECT_ICON}</span>}
            >
              {project.name}
            </ProjectScopeButton>
          ))}
        </div>
      </div>
    </div>
  )
}
