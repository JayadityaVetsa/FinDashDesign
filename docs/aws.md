# FinDash queue lab

Run the Java portfolio worker with PostgreSQL, Redis and the AWS SDK for Java. Choose ElasticMQ locally or two real Amazon SQS queues in us-east-1. The lab never needs real holdings, the web database or a provider key. It sends synthetic run IDs. The Next.js website stays on your computer.

## Path A · Permanent $0 infrastructure budget

1. Install Node.js 22.13+ and Docker with Compose v2. Start Docker in Linux container mode. Leave port 18080 free.
2. In PowerShell from the repository root, run the following.

```powershell
npm ci
docker compose version
node scripts/infra-check.cjs
npm run lab:queue
```

3. Look for `Using local ElasticMQ` and two JSON lines containing `revision`, `acceptedMs`, `eventMs` and `alerts`. The first alert list should be empty. The second should contain AAPL. [The test](../bench/jobs.mjs) checks duplicate requests, conflicting retries, owner isolation, calculations and WebSocket delivery. A failed assertion exits with a nonzero status. The script stops its own disposable containers on exit.
4. For the interactive app, use `npm run stack` and open http://localhost:3000. Use a test account and the portfolio dashboard. The full local stack uses its own local ElasticMQ configuration. Grafana is at http://localhost:3100 and Zipkin at http://localhost:9411. Stop with Ctrl+C. Without Docker, `npm run local` runs research and accounts only.

This exercises the AWS SDK and queue contract locally. Describe it as a local SQS-compatible integration. No AWS account, charges or credits are involved.

## Path B · Optional real Amazon SQS and CloudWatch

**Skip this section under a permanent $0 requirement.** Check [account plan and expiration](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier-plans.html) and [SQS pricing](https://aws.amazon.com/sqs/pricing/) first. A Free plan is temporary, ends when credits run out or after six months, and may limit features. Some actions automatically upgrade it. A paid plan can incur charges, including requests, data transfer or account-level logging. A budget alert cannot enforce a spending cap. Do not enable paid features to complete this exercise.

### 1. Set up credentials

Use an isolated development account with MFA and a non-root identity. Install [AWS CLI v2](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html) version 2.32.0 or later. Use an IAM role or user with the [SignInLocalDevelopmentAccess policy](https://docs.aws.amazon.com/cli/latest/userguide/cli-configure-sign-in.html) for console-based CLI login. For an existing IAM Identity Center organization use `aws configure sso --profile findash-lab` and `aws sso login --profile findash-lab` instead. No organization is needed for console-based login.

Use two profiles to keep the deployer's permissions outside the container. The deployer needs CloudFormation change set, stack management and event access for `findash-queue-lab`, and permission to create, read attributes, configure, tag and delete SQS queues under `findash-queue-lab-*`. The template creates no IAM roles. The worker profile only needs to describe this stack and send, receive and delete messages on its run queue. Use the exact worker permissions in step 3. Use an existing sandbox deployer or ask the account administrator for these permissions. Do not use administrator credentials for the worker.

```powershell
aws --version
aws login --profile findash-lab
aws sts get-caller-identity --profile findash-lab --region us-east-1
```

Check the returned account and identity before proceeding. When prompted for a region choose `us-east-1`. Do not paste AWS credentials into the website, code, .env or a screenshot.

### 2. Create only the two queues

From the repository root, after Path A passes, run these commands with the deployer profile. If a stack with this name already belongs to another project, stop. Use a separate account.

```powershell
aws cloudformation validate-template --template-body file://infra/queue-lab.yaml --region us-east-1 --profile findash-lab
aws cloudformation deploy --template-file infra/queue-lab.yaml --stack-name findash-queue-lab --region us-east-1 --profile findash-lab
aws cloudformation describe-stacks --stack-name findash-queue-lab --query 'Stacks[0].{Stack:StackId,Queues:Outputs}' --region us-east-1 --profile findash-lab
```

[CloudFormation](https://docs.aws.amazon.com/cli/latest/reference/cloudformation/deploy.html) returns a stack ARN and the outputs. The [template](../infra/queue-lab.yaml) creates a standard queue encrypted with SQS-managed keys, a 30-second visibility timeout and a [dead-letter queue](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html) after four receives. It does not create ECS, RDS, NAT, a public endpoint or custom alarms.

### 3. Authorize a short worker session and run

In IAM, select the dedicated worker identity, then Permissions → Add permissions → Create inline policy → JSON. Replace the two placeholders with the exact StackId and RunQueueArn output values. Review and save as FinDashQueueLabWorker. Keep the CLI sign-in permission described above.

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {"Effect":"Allow","Action":"cloudformation:DescribeStacks","Resource":"STACK_ARN"},
    {"Effect":"Allow","Action":["sqs:SendMessage","sqs:ReceiveMessage","sqs:DeleteMessage"],"Resource":"RUN_QUEUE_ARN"}
  ]
}
```

```powershell
aws login --profile findash-worker
aws sts get-caller-identity --profile findash-worker --region us-east-1
npm run lab:queue -- --aws findash-worker
```

Confirm the worker account matches the deployer account. The script reads the stack output and [temporary CLI credentials](https://docs.aws.amazon.com/cli/latest/reference/configure/export-credentials.html), then starts an isolated worker and sends two synthetic calculations through the real queue. Docker administrators can inspect the temporary environment. Use a trusted local Docker host and never share container inspection output. An access error should be fixed in the scoped policy. Always clean up, including after failures.

### 4. Collect evidence and clean up

In the AWS console select N. Virginia → SQS → the Runs queue → Monitoring. Inspect NumberOfMessagesSent, NumberOfMessagesReceived and NumberOfMessagesDeleted, plus ApproximateNumberOfMessagesVisible on Failed. These are [built-in CloudWatch metrics](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-available-cloudwatch-metrics.html). Allow time for them to appear. Save the test output and a redacted metric screenshot with the date, region and commit. Counts can include redeliveries. This small smoke test cannot establish production throughput.

If interrupted, remove only the disposable local lab using the following PowerShell commands.

```powershell
$env:ANALYSIS_SECRET = 'cleanup-only'
$env:LAB_QUEUE_URL = 'http://queue:9324/000000000000/analysis'
docker compose -f infra/queue-lab.compose.yaml down --volumes
Remove-Item Env:ANALYSIS_SECRET, Env:LAB_QUEUE_URL
```

Delete the temporary stack and wait until deletion succeeds. This discards the lab messages. Remove the worker inline policy from IAM and sign out.

```powershell
aws cloudformation delete-stack --stack-name findash-queue-lab --region us-east-1 --profile findash-lab
aws cloudformation wait stack-delete-complete --stack-name findash-queue-lab --region us-east-1 --profile findash-lab
aws logout --profile findash-worker
aws logout --profile findash-lab
```

For IAM Identity Center sessions use `aws sso logout` when ready to end all local SSO sessions. Verify the queues are gone in SQS and check Billing again after usage has posted.

## Deployment boundary

[The full reference](../infra/aws.yaml) is a separate design for a funded deployment. Even with ECS desired count zero, creating RDS or networking resources can cost money. A live site also needs application ingress, credentials, persistent account storage, recovery and capacity testing. See [launch review](launch.md). Only claim AWS deployment for resources actually exercised in your account.
