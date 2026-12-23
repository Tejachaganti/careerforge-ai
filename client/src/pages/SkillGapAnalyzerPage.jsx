import PageHeader from "../components/ui/PageHeader"
import SkillGapAnalyzer from "../components/skillgap/SkillGapAnalyzer"

function SkillGapAnalyzerPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Competency Diagnostics"
        title="Skill Gap Intelligence"
        description="Evidence-grounded gap analysis comparing your verified technical profile against role requirements."
      />
      <SkillGapAnalyzer />
    </div>
  )
}

export default SkillGapAnalyzerPage