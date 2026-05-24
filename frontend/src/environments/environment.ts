// Update apiBaseUrl with the output from `./deploy.sh` (the ApiBaseUrl stack output).
export const environment = {
  production: false,
  apiBaseUrl: 'https://YOUR_API_ID.execute-api.us-east-1.amazonaws.com/prod',
};
