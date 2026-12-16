/*
 * Publishes the game to https://heartwood.busyweb.co.za.
 *
 *   npm run deploy        type-check, build, bring the AWS setup in line with infra/heartwood.yaml, upload the page
 *   npm run deploy:page   the same without the AWS setup step: the quick one, for when only the game changed
 *
 * Everything in AWS (bucket, CloudFront, DNS) belongs to the CloudFormation stack below and is changed only by
 * editing infra/heartwood.yaml. The one thing CloudFormation cannot do is put a file in the bucket, so the page
 * itself is copied up afterwards.
 *
 * Needs the AWS CLI signed in: "aws sso login --profile heartwood".
 *
 * The page is uploaded with "no-cache", so CloudFront checks the bucket for a newer copy on every visit and
 * browsers re-download only when it has changed. Every deploy also clears CloudFront's whole cache, to be
 * certain; that finishes by itself within a minute or so, and the script does not wait for it.
 */
import { execFileSync } from 'node:child_process';

const PROFILE = 'heartwood';
const REGION = 'af-south-1';
const STACK = 'heartwood-site';
const TEMPLATE = 'infra/heartwood.yaml';
const BUCKET = 'heartwood.busyweb.co.za';
const URL = 'https://heartwood.busyweb.co.za/';

const pageOnly = process.argv.includes('--page-only');
const aws = (...args) =>
  execFileSync('aws', [...args, '--profile', PROFILE, '--region', REGION], {
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });

const started = Date.now();
if (!pageOnly) {
  aws(
    'cloudformation',
    'deploy',
    '--stack-name',
    STACK,
    '--template-file',
    TEMPLATE,
    '--no-fail-on-empty-changeset',
  );
}
aws(
  's3',
  'sync',
  'release',
  `s3://${BUCKET}`,
  '--delete', // anything in the bucket that is not in release/ goes
  '--cache-control',
  'no-cache',
  '--content-type',
  '"text/html; charset=utf-8"',
);
// Tell CloudFront to drop every copy it holds, at all its locations. The id comes from the stack, so it is never stale.
const distribution = execFileSync(
  'aws',
  [
    ...['cloudformation', 'describe-stacks', '--stack-name', STACK],
    ...['--query', '"Stacks[0].Outputs[?OutputKey==\`DistributionId\`].OutputValue"', '--output', 'text'],
    ...['--profile', PROFILE, '--region', REGION],
  ],
  { encoding: 'utf8', shell: process.platform === 'win32' },
).trim();
aws(
  'cloudfront',
  'create-invalidation',
  '--distribution-id',
  distribution,
  '--paths',
  '"/*"',
  '--query',
  'Invalidation.Status',
);
console.log(`Published to ${URL} in ${((Date.now() - started) / 1000).toFixed(1)} s`);
