import inquirer from "inquirer";

import { getAppRuntime } from "../../app/runtime.js";

/**
 * Starts a simple terminal spinner for pending agent work.
 *
 * @param label Spinner label.
 * @returns Function that stops the spinner.
 */
function startThinkingLoader(label: string): () => void {
  const frames = ["|", "/", "-", "\\"];
  let frameIndex = 0;

  process.stdout.write(`\r${frames[frameIndex]} ${label}`);

  const timer = setInterval(() => {
    frameIndex = (frameIndex + 1) % frames.length;
    process.stdout.write(`\r${frames[frameIndex]} ${label}`);
  }, 100);

  return () => {
    clearInterval(timer);
    process.stdout.write("\r\x1b[K");
  };
}

/**
 * Prompts the operator to choose a persona and context.
 *
 * @returns Selected CLI context.
 */
async function collectSessionContext() {
  const answers = await inquirer.prompt([
    {
      type: "list",
      name: "actorType",
      message: "Who are you chatting as?",
      choices: [
        { name: "End user", value: "end-user" },
        { name: "Merchant operator", value: "merchant" },
      ],
      default: "end-user",
    },
    {
      type: "input",
      name: "customerId",
      message: "Customer id (optional for merchants)",
      when: (answers) => answers.actorType === "end-user",
    },
  ]);

  return {
    actorType: answers.actorType as "end-user" | "merchant",
    merchantId: undefined,
    customerId: answers.customerId as string | undefined,
  };
}

/**
 * Starts the interactive CLI session.
 *
 * @returns Promise that resolves when the user exits.
 */
async function startCli() {
  const runtime = getAppRuntime();
  runtime.logger.level = "warn";

  const session = await collectSessionContext();
  const resolvedMerchantId = await runtime.services.merchantResolver.resolveMerchantId();
  const history: Array<{ role: "user" | "assistant"; content: string }> = [];

  console.log("");
  console.log("Dodo Payments AI Agent");
  console.log(`Mode: ${runtime.env.runtimeMode}`);
  console.log(`Merchant: ${resolvedMerchantId}`);
  console.log("Commands: /examples, /reset, /exit");
  console.log("");

  while (true) {
    const { message } = await inquirer.prompt([
      {
        type: "input",
        name: "message",
        message: "You",
      },
    ]);

    const trimmedMessage = (message as string).trim();

    if (!trimmedMessage) {
      continue;
    }

    if (trimmedMessage === "/exit") {
      break;
    }

    if (trimmedMessage === "/reset") {
      history.length = 0;
      console.log("Conversation history cleared.");
      continue;
    }

    if (trimmedMessage === "/examples") {
      const examples =
        session.actorType === "merchant"
          ? runtime.services.examples.merchant
          : runtime.services.examples.endUser;
      console.log(examples.map((item, index) => `${index + 1}. ${item}`).join("\n"));
      continue;
    }

    const stopLoader = startThinkingLoader("Thinking");
    const result = await runtime.services.revenueAgent
      .chat({
        actorType: session.actorType,
        merchantId: session.merchantId,
        customerId: session.customerId,
        message: trimmedMessage,
        history,
      })
      .finally(() => {
        stopLoader();
      });

    console.log("");
    console.log(`Agent: ${result.answer}`);

    console.log("");
    history.push({ role: "user", content: trimmedMessage });
    history.push({ role: "assistant", content: result.answer });
  }
}

void startCli();
