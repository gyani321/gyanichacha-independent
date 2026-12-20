"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { ContentManager } from "./content-manager";
import { QuestionBank } from "./question-bank";
import { AssessmentLibrary } from "./assessment-library";

export function ContributorLibrary({ questions = false }: { questions?: boolean }) {
  const studio = useTranslations("auth.cms.studio");
  const d = useTranslations("auth.cms.direct");
  const options = questions ? ["question", "assessments"] : ["lesson", "note", "resource"];
  const [active, setActive] = useState(questions ? "question" : "lesson");
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2" role="group" aria-label={studio("title")}>
        {options.map((type) => (
          <Button
            key={type}
            data-leave-editor=""
            aria-pressed={active === type}
            variant={active === type ? "primary" : "secondary"}
            onClick={() => setActive(type)}
          >
            {type === "assessments"
              ? d("assessments")
              : type === "question"
                ? studio("tab.question")
                : studio("type." + type)}
          </Button>
        ))}
      </div>
      {active === "assessments" ? (
        <AssessmentLibrary />
      ) : active === "question" ? (
        <QuestionBank />
      ) : (
        <ContentManager key={active} type={active} />
      )}
    </div>
  );
}
