import Button from "../../components/common/Button";
import Card from "../../components/common/Card";

const pillars = [
  {
    title: "For customers",
    points: [
      "Browse services by category, city and price.",
      "Read a provider's experience, portfolio and reviews before you decide.",
      "Send a booking request for a date and time the provider has open.",
    ],
  },
  {
    title: "For providers",
    points: [
      "Create a profile that shows your skills, experience and past work.",
      "List one or more services with your own prices.",
      "Set your weekly hours and accept the requests that suit you.",
    ],
  },
  {
    title: "Built on trust",
    points: [
      "Administrators can verify provider profiles, shown with a Verified badge.",
      "Only customers with a completed booking can leave a review.",
      "Reviews and reports are checked by the SkillConnect team.",
    ],
  },
];

function About() {
  return (
    <>
      <section className="mx-auto max-w-page px-4 pb-10 pt-12 sm:px-8 sm:pb-14 sm:pt-20">
        <p className="inline-flex rounded-full border border-line bg-surface px-4 py-1.5 text-xs font-medium text-ink-soft">
          About SkillConnect
        </p>
        <h1 className="mt-6 max-w-3xl text-3xl font-extrabold leading-tight sm:text-5xl">
          A simple place where{" "}
          <span className="text-brand-600">skills meet the people who need them</span>
        </h1>
        <p className="mt-5 max-w-2xl text-base leading-relaxed text-ink-soft sm:text-lg">
          SkillConnect is a marketplace for everyday skills and services, from
          electricians and tutors to photographers and designers. Anyone can
          offer their skills, and anyone can find a trusted person for the job.
        </p>
      </section>

      <section className="mx-auto max-w-page px-4 pb-12 sm:px-8 sm:pb-16">
        <div className="grid gap-4 sm:gap-5 md:grid-cols-3">
          {pillars.map((pillar) => (
            <Card key={pillar.title}>
              <h2 className="text-lg font-semibold">{pillar.title}</h2>
              <ul className="mt-4 space-y-3">
                {pillar.points.map((point) => (
                  <li
                    key={point}
                    className="flex gap-3 text-sm leading-relaxed text-ink-muted"
                  >
                    <span
                      aria-hidden="true"
                      className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500"
                    />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-page px-4 pb-12 sm:px-8 sm:pb-16">
        <div className="rounded-2xl border border-line bg-surface p-6 shadow-soft sm:p-10">
          <h2 className="text-2xl font-bold">How payment works</h2>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-ink-soft sm:text-base">
            SkillConnect does not collect or transfer money. The customer and
            the provider agree on how to pay, directly with each other, for
            example in cash, by bank transfer or by UPI. Providers can keep a
            simple note of the payment on the booking, but the website never
            processes or guarantees a payment.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-page px-4 pb-16 sm:px-8 sm:pb-24">
        <div className="text-center">
          <h2 className="text-2xl font-bold sm:text-3xl">Ready to get started?</h2>
          <div className="mx-auto mt-6 flex max-w-sm flex-col gap-3 sm:max-w-none sm:flex-row sm:justify-center">
            <Button to="/services" size="lg" className="w-full sm:w-auto">
              Explore services
            </Button>
            <Button
              to="/become-a-provider"
              variant="secondary"
              size="lg"
              className="w-full sm:w-auto"
            >
              Become a provider
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}

export default About;