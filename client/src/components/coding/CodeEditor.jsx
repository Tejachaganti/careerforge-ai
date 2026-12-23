import Editor from "@monaco-editor/react";

const LANGUAGE_CONFIG = {
  python: {
    monacoLanguage: "python",
    starterCode: `def solution():
    # Write your solution here
    pass
`,
  },

  javascript: {
    monacoLanguage: "javascript",
    starterCode: `function solution() {
  // Write your solution here
}
`,
  },

  java: {
    monacoLanguage: "java",
    starterCode: `public class Main {
    public static void main(String[] args) {
        // Write your solution here
    }
}
`,
  },

  cpp: {
    monacoLanguage: "cpp",
    starterCode: `#include <iostream>

int main() {
    // Write your solution here
    return 0;
}
`,
  },
};

function CodeEditor({
  language = "python",
  value,
  onChange,
  height = "600px",
}) {
  const config =
    LANGUAGE_CONFIG[language] ||
    LANGUAGE_CONFIG.python;

  const currentCode = value !== undefined ? value : config.starterCode;

  const handleChange = (nextValue) => {
    onChange?.(nextValue ?? "");
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-700 bg-slate-950 shadow-xl">
      <Editor
        height={height}
        language={config.monacoLanguage}
        value={currentCode}
        onChange={handleChange}
        theme="vs-dark"
        options={{
          automaticLayout: true,
          minimap: {
            enabled: false,
          },
          fontSize: 14,
          lineNumbers: "on",
          scrollBeyondLastLine: false,
          wordWrap: "on",
          tabSize: 2,
          padding: {
            top: 16,
            bottom: 16,
          },
        }}
      />
    </div>
  );
}

export { LANGUAGE_CONFIG };
export default CodeEditor;
