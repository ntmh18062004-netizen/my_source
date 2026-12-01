# invoice-v1.6.3.2

> 2026-09-21 17:33

## Thay doi
- d3326a2 fix: 6ab101b7546d03ca32075f91

## Ghi chu
Files thay doi:
 InvoiceApi/Docker/Dockerfile                       | 88 ++++++++++++++++++++
 InvoiceApi/Docker/Dockerfile.dockerignore          | 63 ++++++++++++++
 InvoiceApi/InvoiceApi.csproj                       |  6 +-
 InvoiceApi/Properties/launchSettings.json          |  2 +-
 .../Customers/Invoice/InvoiceService.Base.cs       | 96 ++++++++++++++++++----
 .../Validations/CustomerInfoRequestValidator.cs    | 40 ++++-----
 InvoiceGate/Docker/.dockerignore                   | 83 +++++++++++++++++++
 InvoiceGate/Docker/Dockerfile                      | 86 +++++++++++++++++++
 8 files changed, 425 insertions(+), 39 deletions(-)
