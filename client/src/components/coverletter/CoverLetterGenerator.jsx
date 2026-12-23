import ApplicationMessageWorkspace from "./ApplicationMessageWorkspace"

/**
 * CoverLetterGenerator legacy wrapper
 * Preserved for backwards compatibility, delegating to the unified ApplicationMessageWorkspace.
 */
export default function CoverLetterGenerator(props) {
  return <ApplicationMessageWorkspace {...props} />
}