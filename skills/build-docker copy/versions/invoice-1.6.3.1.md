# invoice-v1.6.3.1

> 2026-09-21 17:08

## Thay doi
- 756b4fc fix: 6ab0dc4b546d03ca32075f59

## Ghi chu
Files thay doi:
 InvoiceApi/Docker/Dockerfile                       | 88 ++++++++++++++++++++++
 InvoiceApi/Docker/Dockerfile.dockerignore          | 63 ++++++++++++++++
 InvoiceApi/InvoiceApi.csproj                       |  6 +-
 InvoiceApi/Properties/launchSettings.json          |  2 +-
 .../Customers/Invoice/InvoiceService.Base.cs       | 65 ++++++++++++++--
 .../Invoice/InvoiceService.CheckStatusTct.cs       |  3 +
 .../Validations/CustomerInfoRequestValidator.cs    | 40 +++++-----
 InvoiceGate/Docker/.dockerignore                   | 83 ++++++++++++++++++++
 InvoiceGate/Docker/Dockerfile                      | 86 +++++++++++++++++++++
 9 files changed, 406 insertions(+), 30 deletions(-)
