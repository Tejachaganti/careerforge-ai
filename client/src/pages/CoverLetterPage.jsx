import { useNavigate } from "react-router-dom"
import { FiBriefcase, FiTarget } from "react-icons/fi"
import PageHeader from "../components/ui/PageHeader"
import { Button } from "../components/ui/DesignSystem"
import ApplicationMessageWorkspace from "../components/coverletter/ApplicationMessageWorkspace"

function CoverLetterPage({ defaultFormat }) {
  const navigate = useNavigate()

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="AI APPLICATION WRITING"
        title="Application Message"
        description="Create a tailored message for your job application."
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              icon={FiTarget}
              onClick={() => navigate("/opportunities?view=matches")}
            >
              Job Match Analyzer
            </Button>
            <Button
              variant="secondary"
              size="sm"
              icon={FiBriefcase}
              onClick={() => navigate("/opportunities?view=discover")}
            >
              Job Tracker
            </Button>
          </div>
        }
      />

      <ApplicationMessageWorkspace defaultFormat={defaultFormat} />
    </div>
  )
}

export default CoverLetterPage